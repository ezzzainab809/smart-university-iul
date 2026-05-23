"""Course registration service.

Step 4a of the registration feature. Owns the business rules that decide what
a student can register for, validates a proposed cart, and atomically commits
new enrollments. The HTTP layer (Step 4b) is a thin wrapper around these
functions.

Key business rules:
- A course is *eligible* if the student has not already passed it
  (grade D- or above counts as passed; F can retake; I/W do not pass).
- All prerequisites must be completed with a passing grade.
- The course must have at least one open section in the current semester.
- Time conflicts across the cart's sections are blocked.
- Total credits across the cart must not exceed degree_plan.max_credits_per_semester.
- A financial hold (any unpaid record from a *past* semester) blocks registration.
- The current time must fall inside the semester's [registration_opens_at,
  registration_closes_at) window.
- Drops are only allowed before semester.add_drop_closes_at.
"""

from dataclasses import dataclass, field
from datetime import date, datetime, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.course import Course, Prerequisite
from app.models.course_offered_season import CourseOfferedSeason
from app.models.course_section import CourseSection
from app.models.degree_plan import DegreePlanCourse
from app.models.enrollment import StudentEnrollment
from app.models.financial import FinancialRecord, TuitionFee
from app.models.schedule import Schedule
from app.models.semester import Semester
from app.models.student import Student


# Grades that count as passing — student does not need to retake the course.
PASSING_GRADES = {
    "A+", "A", "A-",
    "B+", "B", "B-",
    "C+", "C", "C-",
    "D+", "D", "D-",
}
# Grades that mean the course was attempted but not passed; student may retake.
RETAKEABLE_GRADES = {"F"}
# Grades that don't count as either (incomplete, withdrawn).
NONFINAL_GRADES = {"I", "W"}


# ── Public dataclasses ──────────────────────────────────────────────────────


@dataclass
class CartValidation:
    """Result of validating a proposed registration cart."""
    ok: bool
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    total_credits: int = 0


@dataclass
class EligibleCourse:
    """A course the student can register for this semester, with its open sections."""
    course: Course
    sections: list[CourseSection]
    course_year: int | None = None  # year-of-study slot in the student's degree plan


SEMESTERS_PER_YEAR = 2  # Spring + Fall


def _year_of_study_for_student(student: Student) -> int:
    """Approximate year-of-study (1-based) from enrollment_year + today's date.
    Clamped to [1, degree_plan.total_semesters // 2] (default max 5)."""
    now_year = datetime.now(timezone.utc).year
    raw = now_year - student.enrollment_year + 1
    if student.degree_plan and student.degree_plan.total_semesters:
        max_year = max(1, student.degree_plan.total_semesters // SEMESTERS_PER_YEAR)
    else:
        max_year = 5
    return max(1, min(raw, max_year))


def _course_year_from_semester_number(semester_number: int | None) -> int | None:
    """Convert degree_plan_courses.semester_number (1-based) to year (1-based).
    Sem 1, 2 → Year 1. Sem 3, 4 → Year 2. Etc."""
    if semester_number is None:
        return None
    return (semester_number - 1) // SEMESTERS_PER_YEAR + 1


async def _course_year_map(
    db: AsyncSession, degree_plan_id: int
) -> dict[int, int]:
    """Map course_id -> year-of-study for the given degree plan."""
    rows = (await db.execute(
        select(DegreePlanCourse.course_id, DegreePlanCourse.semester_number)
        .where(DegreePlanCourse.degree_plan_id == degree_plan_id)
    )).all()
    out: dict[int, int] = {}
    for course_id, sem_num in rows:
        y = _course_year_from_semester_number(sem_num)
        if y is not None:
            out[course_id] = y
    return out


# ── Semester helpers ────────────────────────────────────────────────────────


async def get_current_semester(db: AsyncSession) -> Semester:
    """Return the Semester row marked is_current=true, or raise NotFoundError."""
    result = await db.execute(select(Semester).where(Semester.is_current == True))
    sem = result.unique().scalar_one_or_none()
    if not sem:
        raise NotFoundError("No current semester is set. Ask an admin to mark one.")
    return sem


def _registration_open(sem: Semester, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    return sem.registration_opens_at <= now < sem.registration_closes_at


def _add_drop_open(sem: Semester, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    return now < sem.add_drop_closes_at


# ── Financial hold ──────────────────────────────────────────────────────────


async def has_financial_hold(db: AsyncSession, student_id: int) -> bool:
    """True if the student has any unpaid FinancialRecord from a semester
    that has already ended (i.e., past semesters only — the current semester's
    pending invoice doesn't block registration for the next term)."""
    today = date.today()
    result = await db.execute(
        select(FinancialRecord.id)
        .join(Semester, Semester.id == FinancialRecord.semester_id)
        .where(FinancialRecord.student_id == student_id)
        .where(FinancialRecord.status != "paid")
        .where(Semester.end_date < today)
        .limit(1)
    )
    return result.scalar_one_or_none() is not None


# ── Eligibility helpers ─────────────────────────────────────────────────────


async def _passed_course_ids(db: AsyncSession, student_id: int) -> set[int]:
    """Course IDs the student has already passed (does not need to retake)."""
    result = await db.execute(
        select(CourseSection.course_id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.in_(PASSING_GRADES))
    )
    return {row[0] for row in result.all()}


async def _in_progress_course_ids(db: AsyncSession, student_id: int) -> set[int]:
    """Course IDs the student is currently enrolled in (any semester).
    Used to EXCLUDE already-taken courses from the candidate list — a student
    who is enrolled in CCE410 shouldn't see CCE410 as eligible to re-register."""
    result = await db.execute(
        select(CourseSection.course_id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress")))
    )
    return {row[0] for row in result.all()}


async def _prereq_satisfying_in_progress_course_ids(
    db: AsyncSession, student_id: int
) -> set[int]:
    """Course IDs the student is in-progress in WHOSE SEMESTER HASN'T ENDED.
    These count toward prereq satisfaction: the student is genuinely on track
    to complete them before the next semester starts. If the semester has
    ENDED but the grade isn't entered yet, the course does NOT count here —
    that's a stale state, and we wait for the grade before unlocking the next
    course in the sequence (time-aware rule)."""
    today = date.today()
    result = await db.execute(
        select(CourseSection.course_id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .join(Semester, Semester.id == CourseSection.semester_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress")))
        .where(Semester.end_date >= today)
    )
    return {row[0] for row in result.all()}


async def _prereq_map(db: AsyncSession, course_ids: list[int]) -> dict[int, list[int]]:
    """Return {course_id: [prerequisite_course_id, ...]} for the given courses."""
    if not course_ids:
        return {}
    result = await db.execute(
        select(Prerequisite.course_id, Prerequisite.prerequisite_course_id)
        .where(Prerequisite.course_id.in_(course_ids))
    )
    out: dict[int, list[int]] = {}
    for course_id, prereq_id in result.all():
        out.setdefault(course_id, []).append(prereq_id)
    return out


# ── Eligible courses (main read) ────────────────────────────────────────────


async def get_eligible_courses(
    db: AsyncSession, student_id: int, semester_id: int | None = None
) -> list[EligibleCourse]:
    """List the courses the student can register for this semester, paired
    with their open sections. If ``semester_id`` is None the current semester
    is used."""
    student = (await db.execute(
        select(Student)
        .options(selectinload(Student.degree_plan))
        .where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError("Student not found")
    if not student.degree_plan_id:
        raise BadRequestError("Student has no degree plan assigned")

    if semester_id is None:
        semester_id = (await get_current_semester(db)).id

    # 1. Candidate courses = the student's degree plan
    year_map = await _course_year_map(db, student.degree_plan_id)
    plan_course_ids = list(year_map.keys())
    if not plan_course_ids:
        return []

    # 2. Filter to those that have at least one section in this semester
    sections_result = await db.execute(
        select(CourseSection)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.semester_id == semester_id)
        .where(CourseSection.course_id.in_(plan_course_ids))
    )
    sections_by_course: dict[int, list[CourseSection]] = {}
    for sec in sections_result.unique().scalars():
        sections_by_course.setdefault(sec.course_id, []).append(sec)

    if not sections_by_course:
        return []

    # 3. Exclude already-passed and currently-enrolled
    passed = await _passed_course_ids(db, student_id)
    in_progress = await _in_progress_course_ids(db, student_id)

    candidate_course_ids = [
        cid for cid in sections_by_course.keys()
        if cid not in passed and cid not in in_progress
    ]
    if not candidate_course_ids:
        return []

    # 4. Year filter: only show courses at or below the student's year-of-study
    # (earlier years are still allowed so failed-course retakes work). Future
    # years are hidden.
    year_of_study = _year_of_study_for_student(student)
    candidate_course_ids = [
        cid for cid in candidate_course_ids
        if year_map.get(cid, 99) <= year_of_study
    ]
    if not candidate_course_ids:
        return []

    # 5. Filter by prerequisites — every prereq must be either passed OR
    # currently in progress IN A SEMESTER THAT HASN'T ENDED. The time check
    # prevents the "stale in-progress" case: if a prereq's semester has
    # already ended but its grade isn't entered yet, we don't know whether
    # the student passed, so we don't let them register for the next course
    # in the sequence until the professor enters the grade.
    in_progress_for_prereq = await _prereq_satisfying_in_progress_course_ids(
        db, student_id
    )
    prereq_satisfied = passed | in_progress_for_prereq
    prereqs = await _prereq_map(db, candidate_course_ids)
    eligible: list[EligibleCourse] = []
    for course_id in candidate_course_ids:
        required = prereqs.get(course_id, [])
        if all(p in prereq_satisfied for p in required):
            sections = sections_by_course[course_id]
            # The relationship is lazy=joined, so .course is already loaded
            course = sections[0].course
            eligible.append(EligibleCourse(
                course=course,
                sections=sections,
                course_year=year_map.get(course_id),
            ))

    # Sort: by year, then by code, for predictable display
    eligible.sort(key=lambda ec: (ec.course_year or 99, ec.course.code))
    return eligible


async def get_student_year_of_study(
    db: AsyncSession, student_id: int
) -> int:
    """Public helper for routers that need to display year-of-study."""
    student = (await db.execute(
        select(Student)
        .options(selectinload(Student.degree_plan))
        .where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError("Student not found")
    return _year_of_study_for_student(student)


# ── Cart validation ─────────────────────────────────────────────────────────


def _times_overlap(a_start, a_end, b_start, b_end) -> bool:
    return a_start < b_end and b_start < a_end


async def validate_cart(
    db: AsyncSession, student_id: int, section_ids: list[int]
) -> CartValidation:
    """Run all guard checks on a proposed cart without committing anything.
    Returns CartValidation with ok=True only if every rule passes."""
    result = CartValidation(ok=True)
    if not section_ids:
        result.ok = False
        result.errors.append("Cart is empty.")
        return result

    # Load student + degree plan
    student = (await db.execute(
        select(Student)
        .options(selectinload(Student.degree_plan))
        .where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student:
        result.ok = False
        result.errors.append("Student not found.")
        return result
    if student.academic_status != "active":
        result.ok = False
        result.errors.append(
            f"Student academic_status is '{student.academic_status}', "
            "cannot register."
        )

    # Load sections (with course + semester) — single query
    sections_result = await db.execute(
        select(CourseSection)
        .options(
            selectinload(CourseSection.course),
            selectinload(CourseSection.semester),
        )
        .where(CourseSection.id.in_(section_ids))
    )
    sections = list(sections_result.unique().scalars().all())
    if len(sections) != len(set(section_ids)):
        result.ok = False
        result.errors.append("One or more sections do not exist.")
        return result

    # All sections must be in the same semester
    semester_ids = {s.semester_id for s in sections}
    if len(semester_ids) > 1:
        result.ok = False
        result.errors.append("Cart contains sections from multiple semesters.")
        return result
    target_semester: Semester = sections[0].semester

    # Registration window
    if not _registration_open(target_semester):
        result.ok = False
        result.errors.append(
            f"Registration for {target_semester.name} is not open right now."
        )

    # Financial hold
    if await has_financial_hold(db, student_id):
        result.ok = False
        result.errors.append(
            "Cannot register: you have an unpaid balance from a previous semester."
        )

    # Capacity
    for s in sections:
        if s.enrolled_count >= s.capacity:
            result.ok = False
            result.errors.append(
                f"{s.course.code} section {s.section_code} is full "
                f"({s.enrolled_count}/{s.capacity})."
            )

    # Already enrolled / passed
    passed = await _passed_course_ids(db, student_id)
    in_progress = await _in_progress_course_ids(db, student_id)
    for s in sections:
        if s.course_id in passed:
            result.ok = False
            result.errors.append(
                f"You have already passed {s.course.code}."
            )
        if s.course_id in in_progress:
            result.ok = False
            result.errors.append(
                f"You are already enrolled in {s.course.code}."
            )

    # Duplicate courses in the cart itself
    seen_courses: set[int] = set()
    for s in sections:
        if s.course_id in seen_courses:
            result.ok = False
            result.errors.append(
                f"Cart has two sections of {s.course.code}; pick only one."
            )
        seen_courses.add(s.course_id)

    # Prerequisites
    prereqs = await _prereq_map(db, [s.course_id for s in sections])
    for s in sections:
        missing = [p for p in prereqs.get(s.course_id, []) if p not in passed]
        if missing:
            # Resolve missing course codes for a nicer message
            codes_result = await db.execute(
                select(Course.code).where(Course.id.in_(missing))
            )
            codes = [r[0] for r in codes_result.all()]
            result.ok = False
            result.errors.append(
                f"{s.course.code} requires: {', '.join(codes)}."
            )

    # Credit cap
    total_credits = sum(s.course.credits for s in sections)
    result.total_credits = total_credits
    max_credits = (
        student.degree_plan.max_credits_per_semester
        if student.degree_plan else 21
    )
    if total_credits > max_credits:
        result.ok = False
        result.errors.append(
            f"Cart totals {total_credits} credits; max is {max_credits}."
        )

    # Time conflicts — pull schedules for all cart sections in one query
    if len(sections) > 1:
        schedules_result = await db.execute(
            select(Schedule).where(Schedule.section_id.in_([s.id for s in sections]))
        )
        all_schedules = list(schedules_result.unique().scalars().all())
        # Group by section for clearer error messages
        section_label = {s.id: f"{s.course.code} sec {s.section_code}" for s in sections}
        for i, a in enumerate(all_schedules):
            for b in all_schedules[i + 1:]:
                if a.section_id == b.section_id:
                    continue
                if a.day_of_week != b.day_of_week:
                    continue
                if _times_overlap(a.start_time, a.end_time, b.start_time, b.end_time):
                    result.ok = False
                    result.errors.append(
                        f"Time conflict: {section_label[a.section_id]} and "
                        f"{section_label[b.section_id]} both meet "
                        f"{a.day_of_week} {a.start_time}-{a.end_time}."
                    )

    return result


# ── Register (the commit) ───────────────────────────────────────────────────


async def _recompute_financial_record(
    db: AsyncSession, student_id: int, semester_id: int
) -> FinancialRecord | None:
    """Recalculate the student's FinancialRecord for a given semester based on
    the credits they are CURRENTLY enrolled/completed in that semester. Upserts
    the record. Caller is responsible for committing the surrounding transaction.

    Formula: total = (sum of credits this semester) * per_credit_fee + registration_fee
    Tuition rate is the most-recent TuitionFee row for the student's department."""
    student = (await db.execute(
        select(Student).where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student or not student.department_id:
        return None

    # Pick the most recent TuitionFee for the department. If none, the cost
    # will be zero — we still upsert the record to make the semester visible.
    fee = (await db.execute(
        select(TuitionFee)
        .where(TuitionFee.department_id == student.department_id)
        .order_by(TuitionFee.academic_year.desc())
        .limit(1)
    )).unique().scalar_one_or_none()
    per_credit = float(fee.per_credit_fee) if fee else 0.0
    reg_fee = float(fee.registration_fee) if fee else 0.0

    # Sum credits across the student's active+completed enrollments in this
    # semester. "withdrawn" is excluded so dropping a course reduces the bill.
    credits_row = await db.execute(
        select(func.coalesce(func.sum(Course.credits), 0))
        .select_from(StudentEnrollment)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(CourseSection.semester_id == semester_id)
        .where(StudentEnrollment.status.in_(
            ("enrolled", "in_progress", "completed")
        ))
    )
    total_credits = int(credits_row.scalar_one() or 0)
    total_amount = total_credits * per_credit + (reg_fee if total_credits > 0 else 0.0)

    existing = (await db.execute(
        select(FinancialRecord)
        .where(FinancialRecord.student_id == student_id)
        .where(FinancialRecord.semester_id == semester_id)
    )).unique().scalar_one_or_none()

    if existing:
        existing.total_amount = total_amount
        # Recompute status from paid/total — paid covers it iff paid >= total
        paid = float(existing.paid_amount or 0)
        if paid >= total_amount and total_amount > 0:
            existing.status = "paid"
        elif total_amount == 0:
            existing.status = "paid"  # nothing to pay
        else:
            existing.status = "pending"
        return existing

    if total_amount == 0:
        return None  # nothing to bill

    record = FinancialRecord(
        student_id=student_id,
        semester_id=semester_id,
        total_amount=total_amount,
        paid_amount=0,
        status="pending",
    )
    db.add(record)
    return record


async def register(
    db: AsyncSession, student_id: int, section_ids: list[int]
) -> list[StudentEnrollment]:
    """Validate the cart and, if it passes every rule, atomically insert
    enrollments and bump enrolled_count on each section. Also upserts the
    student's FinancialRecord for this semester so the bill stays in sync."""
    validation = await validate_cart(db, student_id, section_ids)
    if not validation.ok:
        raise BadRequestError("; ".join(validation.errors))

    # Row-lock the sections for the duration of the transaction so two
    # concurrent registrations can't both pass the capacity check and overfill.
    # `noload('*')` suppresses the lazy="joined" eager-loads on CourseSection
    # (course/semester/instructor and their chains). Without it, the SELECT
    # would LEFT JOIN those tables and Postgres rejects "FOR UPDATE cannot be
    # applied to the nullable side of an outer join". For this lock query we
    # only need the direct columns (enrolled_count, capacity, semester_id).
    from sqlalchemy.orm import noload
    locked = (await db.execute(
        select(CourseSection)
        .options(noload("*"))
        .where(CourseSection.id.in_(section_ids))
        .with_for_update()
    )).unique().scalars().all()

    # Re-check capacity after locking (another tx may have filled them).
    for sec in locked:
        if sec.enrolled_count >= sec.capacity:
            raise BadRequestError(
                f"Section {sec.id} is now full; please pick another section."
            )

    enrollments: list[StudentEnrollment] = []
    semester_ids: set[int] = set()
    for sec in locked:
        enrollment = StudentEnrollment(
            student_id=student_id,
            section_id=sec.id,
            status="enrolled",
        )
        db.add(enrollment)
        sec.enrolled_count += 1
        enrollments.append(enrollment)
        semester_ids.add(sec.semester_id)

    # Flush so the new enrollments are visible to the financial recomputation.
    await db.flush()
    for sem_id in semester_ids:
        await _recompute_financial_record(db, student_id, sem_id)

    await db.commit()
    for e in enrollments:
        await db.refresh(e)
    return enrollments


# ── Drop ────────────────────────────────────────────────────────────────────


async def drop(db: AsyncSession, student_id: int, enrollment_id: int) -> None:
    """Drop an enrollment. Only allowed before the semester's
    add_drop_closes_at deadline."""
    enrollment = (await db.execute(
        select(StudentEnrollment)
        .options(
            selectinload(StudentEnrollment.section).selectinload(CourseSection.semester)
        )
        .where(StudentEnrollment.id == enrollment_id)
    )).unique().scalar_one_or_none()
    if not enrollment:
        raise NotFoundError("Enrollment not found.")
    if enrollment.student_id != student_id:
        raise ForbiddenError("Not your enrollment.")
    if enrollment.status not in ("enrolled", "in_progress"):
        raise BadRequestError(
            f"Cannot drop an enrollment with status '{enrollment.status}'."
        )

    sem = enrollment.section.semester
    if not _add_drop_open(sem):
        raise BadRequestError(
            f"Add/drop window for {sem.name} closed on "
            f"{sem.add_drop_closes_at:%Y-%m-%d}."
        )

    # Mark withdrawn + decrement capacity. Lock the section row first.
    locked_section = (await db.execute(
        select(CourseSection)
        .where(CourseSection.id == enrollment.section_id)
        .with_for_update()
    )).unique().scalar_one()
    locked_section.enrolled_count = max(0, locked_section.enrolled_count - 1)
    enrollment.status = "withdrawn"

    # Keep the bill in sync: dropped credits should reduce the total_amount.
    await db.flush()
    await _recompute_financial_record(db, student_id, sem.id)

    await db.commit()


# ────────────────────────────────────────────────────────────────────────────
# Admin operations (Step 4c)
# ────────────────────────────────────────────────────────────────────────────


async def list_semesters(db: AsyncSession) -> list[Semester]:
    result = await db.execute(
        select(Semester).order_by(Semester.year.desc(), Semester.type)
    )
    return list(result.unique().scalars().all())


async def create_semester(db: AsyncSession, data: dict) -> Semester:
    # Enforce: at most one row with is_current=true. If the caller sets
    # is_current=True, clear it on every other row first.
    if data.get("is_current"):
        await db.execute(
            Semester.__table__.update()
            .where(Semester.is_current == True)
            .values(is_current=False)
        )
    sem = Semester(**data)
    db.add(sem)
    await db.commit()
    await db.refresh(sem)
    return sem


async def update_semester(
    db: AsyncSession, semester_id: int, data: dict
) -> Semester:
    sem = (await db.execute(
        select(Semester).where(Semester.id == semester_id)
    )).unique().scalar_one_or_none()
    if not sem:
        raise NotFoundError("Semester not found")

    # Handle is_current toggle: if turning ON, clear all others first.
    if data.get("is_current") is True and not sem.is_current:
        await db.execute(
            Semester.__table__.update()
            .where(Semester.is_current == True)
            .values(is_current=False)
        )

    for key, value in data.items():
        if value is not None:
            setattr(sem, key, value)
    await db.commit()
    await db.refresh(sem)
    return sem


async def delete_semester(db: AsyncSession, semester_id: int) -> None:
    sec_count = (await db.execute(
        select(func.count(CourseSection.id))
        .where(CourseSection.semester_id == semester_id)
    )).scalar_one()
    if sec_count > 0:
        raise BadRequestError(
            f"Cannot delete semester: {sec_count} section(s) still belong to it."
        )
    sem = await db.get(Semester, semester_id)
    if not sem:
        raise NotFoundError("Semester not found")
    await db.delete(sem)
    await db.commit()


async def open_semester(db: AsyncSession, semester_id: int) -> dict:
    """Bulk-instantiate course sections for a semester from the catalog rule
    `course_offered_seasons`. Idempotent: courses that already have a section
    in this semester are skipped.

    Returns a summary dict for the response."""
    sem = (await db.execute(
        select(Semester).where(Semester.id == semester_id)
    )).unique().scalar_one_or_none()
    if not sem:
        raise NotFoundError("Semester not found")

    # Courses that the catalog says are offered in this season.
    season_rows = await db.execute(
        select(CourseOfferedSeason.course_id, Course.instructor_id)
        .join(Course, Course.id == CourseOfferedSeason.course_id)
        .where(CourseOfferedSeason.season == sem.type)
        .where(Course.is_active == True)
    )
    candidates = list(season_rows.all())

    if not candidates:
        return {
            "semester_id": semester_id,
            "sections_created": 0,
            "courses_skipped": 0,
            "courses_without_season": 0,
        }

    # Courses already with a section in this semester (any section_code).
    existing_rows = await db.execute(
        select(CourseSection.course_id)
        .where(CourseSection.semester_id == semester_id)
    )
    existing = {row[0] for row in existing_rows.all()}

    created = 0
    skipped = 0
    for course_id, instructor_id in candidates:
        if course_id in existing:
            skipped += 1
            continue
        db.add(CourseSection(
            course_id=course_id,
            semester_id=semester_id,
            section_code="A",
            instructor_id=instructor_id,
            capacity=40,
            enrolled_count=0,
        ))
        created += 1

    await db.commit()
    return {
        "semester_id": semester_id,
        "sections_created": created,
        "courses_skipped": skipped,
        "courses_without_season": 0,
    }


async def list_sections(
    db: AsyncSession,
    semester_id: int | None = None,
    course_id: int | None = None,
) -> list[CourseSection]:
    query = select(CourseSection)
    if semester_id is not None:
        query = query.where(CourseSection.semester_id == semester_id)
    if course_id is not None:
        query = query.where(CourseSection.course_id == course_id)
    query = query.order_by(
        CourseSection.semester_id.desc(),
        CourseSection.course_id,
        CourseSection.section_code,
    )
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def create_section(db: AsyncSession, data: dict) -> CourseSection:
    sec = CourseSection(**data)
    db.add(sec)
    await db.commit()
    await db.refresh(sec)
    return sec


async def update_section(
    db: AsyncSession, section_id: int, data: dict
) -> CourseSection:
    sec = await db.get(CourseSection, section_id)
    if not sec:
        raise NotFoundError("Section not found")
    for key, value in data.items():
        if value is not None:
            setattr(sec, key, value)
    # Capacity sanity check
    if sec.capacity < sec.enrolled_count:
        raise BadRequestError(
            f"Cannot set capacity below current enrolled_count "
            f"({sec.enrolled_count})."
        )
    await db.commit()
    await db.refresh(sec)
    return sec


async def delete_section(db: AsyncSession, section_id: int) -> None:
    enrolled = (await db.execute(
        select(func.count(StudentEnrollment.id))
        .where(StudentEnrollment.section_id == section_id)
    )).scalar_one()
    if enrolled > 0:
        raise BadRequestError(
            f"Cannot delete section: {enrolled} student enrollment(s) reference it."
        )
    sec = await db.get(CourseSection, section_id)
    if not sec:
        raise NotFoundError("Section not found")
    await db.delete(sec)
    await db.commit()


# ── Section setup wizard (Step 6b) ──────────────────────────────────────────


async def get_section_with_schedules(
    db: AsyncSession, section_id: int
) -> tuple[CourseSection, list[Schedule]]:
    """Fetch a section and its current schedule entries (for the wizard)."""
    sec = (await db.execute(
        select(CourseSection)
        .options(
            selectinload(CourseSection.course),
            selectinload(CourseSection.semester),
            selectinload(CourseSection.instructor),
        )
        .where(CourseSection.id == section_id)
    )).unique().scalar_one_or_none()
    if not sec:
        raise NotFoundError("Section not found")
    schedules = list((await db.execute(
        select(Schedule)
        .where(Schedule.section_id == section_id)
        .order_by(Schedule.day_of_week, Schedule.start_time)
    )).unique().scalars().all())
    return sec, schedules


async def update_section_with_schedules(
    db: AsyncSession, section_id: int, data: dict
) -> tuple[CourseSection, list[Schedule]]:
    """Atomic admin-side update: change section fields AND replace its
    schedule entries in a single transaction."""
    sec = (await db.execute(
        select(CourseSection)
        .options(selectinload(CourseSection.instructor))
        .where(CourseSection.id == section_id)
    )).unique().scalar_one_or_none()
    if not sec:
        raise NotFoundError("Section not found")

    if data.get("instructor_id") is not None or "instructor_id" in data:
        sec.instructor_id = data.get("instructor_id")
    if data.get("section_code") is not None:
        sec.section_code = data["section_code"]
    if data.get("capacity") is not None:
        if data["capacity"] < sec.enrolled_count:
            raise BadRequestError(
                f"Cannot set capacity below current enrolled_count "
                f"({sec.enrolled_count})."
            )
        sec.capacity = data["capacity"]

    # Flush so the FK change to instructor_id is visible, then reload the
    # joined instructor for the schedule denormalization below.
    await db.flush()
    await db.refresh(sec, ["instructor"])

    instructor_name: str | None = None
    if sec.instructor:
        first = getattr(sec.instructor, "first_name", "") or ""
        last = getattr(sec.instructor, "last_name", "") or ""
        instructor_name = f"{first} {last}".strip() or None

    # Replace schedules
    await db.execute(delete(Schedule).where(Schedule.section_id == section_id))
    for entry in data.get("schedules", []):
        db.add(Schedule(
            section_id=section_id,
            instructor_name=instructor_name,
            day_of_week=entry["day_of_week"],
            start_time=entry["start_time"],
            end_time=entry["end_time"],
            room=entry.get("room"),
            building=entry.get("building"),
        ))
    await db.commit()
    return await get_section_with_schedules(db, section_id)


def _parse_time_str(s: str):
    """Accept 'HH:MM' or 'HH:MM:SS' and return a datetime.time."""
    from datetime import time as _time
    parts = s.split(":")
    h = int(parts[0])
    m = int(parts[1]) if len(parts) > 1 else 0
    sec = int(parts[2]) if len(parts) > 2 else 0
    return _time(h, m, sec)


def _slots_overlap(a_start, a_end, b_start, b_end) -> bool:
    return a_start < b_end and b_start < a_end


async def check_section_conflicts(
    db: AsyncSession, section_id: int, proposed: list[dict]
) -> list[dict]:
    """For a section's *proposed* schedules, return overlaps with OTHER
    sections in the same semester whose course shares at least one
    year-of-study slot (in any degree plan) with this section's course.

    Conflicts are advisory — admin can save anyway."""
    sec = (await db.execute(
        select(CourseSection)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.id == section_id)
    )).unique().scalar_one_or_none()
    if not sec:
        raise NotFoundError("Section not found")

    if not proposed:
        return []

    # My years (any degree plan that contains this course)
    my_rows = (await db.execute(
        select(DegreePlanCourse.semester_number)
        .where(DegreePlanCourse.course_id == sec.course_id)
    )).all()
    my_years = {
        _course_year_from_semester_number(r[0])
        for r in my_rows
        if r[0] is not None
    }
    if not my_years:
        return []  # not in any degree plan → no conflict context

    # All OTHER sections in the same semester whose course shares a year
    candidate_rows = (await db.execute(
        select(CourseSection, DegreePlanCourse.semester_number)
        .join(DegreePlanCourse, DegreePlanCourse.course_id == CourseSection.course_id)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.semester_id == sec.semester_id)
        .where(CourseSection.id != sec.id)
    )).all()

    # Group by section, keep the set of years that course belongs to in any plan
    by_section: dict[int, tuple[CourseSection, set[int]]] = {}
    for other_sec, sem_num in candidate_rows:
        year = _course_year_from_semester_number(sem_num)
        if year is None:
            continue
        entry = by_section.setdefault(other_sec.id, (other_sec, set()))
        entry[1].add(year)

    # Filter to sections sharing at least one year with my_years
    shared: list[tuple[CourseSection, int]] = []
    for other_sec, years in by_section.values():
        shared_years = years & my_years
        if not shared_years:
            continue
        # Pick the smallest shared year for the message
        shared.append((other_sec, min(shared_years)))
    if not shared:
        return []

    # Fetch schedules for all shared sections
    other_ids = [s.id for s, _ in shared]
    other_schedules_rows = (await db.execute(
        select(Schedule).where(Schedule.section_id.in_(other_ids))
    )).unique().scalars().all()
    schedules_by_section: dict[int, list[Schedule]] = {}
    for sch in other_schedules_rows:
        schedules_by_section.setdefault(sch.section_id, []).append(sch)

    conflicts: list[dict] = []
    for other_sec, shared_year in shared:
        for other_sch in schedules_by_section.get(other_sec.id, []):
            for prop in proposed:
                if prop["day_of_week"] != other_sch.day_of_week:
                    continue
                p_start = _parse_time_str(prop["start_time"])
                p_end = _parse_time_str(prop["end_time"])
                if _slots_overlap(
                    p_start, p_end, other_sch.start_time, other_sch.end_time
                ):
                    conflicts.append({
                        "other_section_id": other_sec.id,
                        "other_course_code": (
                            other_sec.course.code if other_sec.course else None
                        ),
                        "other_course_name": (
                            other_sec.course.name if other_sec.course else None
                        ),
                        "other_section_code": other_sec.section_code,
                        "shared_year": shared_year,
                        "day_of_week": prop["day_of_week"],
                        "start_time": prop["start_time"],
                        "end_time": prop["end_time"],
                        "other_start_time": str(other_sch.start_time),
                        "other_end_time": str(other_sch.end_time),
                    })
    return conflicts
