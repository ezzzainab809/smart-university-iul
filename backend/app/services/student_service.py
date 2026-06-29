from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import lazyload

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.course_section import CourseSection
from app.models.degree_plan import DegreePlan, DegreePlanCourse
from app.models.enrollment import StudentEnrollment
from app.models.financial import FinancialRecord
from app.models.schedule import Schedule
from app.models.semester import Semester
from app.models.student import Student

GRADE_POINTS = {
    "A+": 4.0, "A": 4.0, "A-": 3.7,
    "B+": 3.3, "B": 3.0, "B-": 2.7,
    "C+": 2.3, "C": 2.0, "C-": 1.7,
    "D+": 1.3, "D": 1.0, "D-": 0.7,
    "F": 0.0,
}

MIN_GRADUATION_GPA = 2.0


def compute_letter_from_total(total: float) -> str:
    """Map a total score (0-100, partial+final) to the IUL letter grade scale."""
    if total >= 95:
        return "A+"
    if total >= 90:
        return "A"
    if total >= 85:
        return "B+"
    if total >= 80:
        return "B"
    if total >= 75:
        return "C+"
    if total >= 70:
        return "C"
    if total >= 65:
        return "D+"
    if total >= 60:
        return "D"
    return "F"


async def get_student_by_user_id(db: AsyncSession, user_id: int) -> Student:
    result = await db.execute(select(Student).where(Student.user_id == user_id))
    student = result.unique().scalar_one_or_none()
    if not student:
        raise NotFoundError("Student profile not found")
    return student


async def get_enrolled_courses(
    db: AsyncSession, student_id: int, semester: str | None = None
) -> list[StudentEnrollment]:
    query = select(StudentEnrollment).where(
        StudentEnrollment.student_id == student_id,
    )
    if semester:
        query = query.where(
            StudentEnrollment.section.has(
                CourseSection.semester.has(Semester.name == semester)
            )
        )
    query = query.order_by(StudentEnrollment.enrolled_at.desc())
    result = await db.execute(query)
    return list(result.unique().scalars().all())


async def calculate_gpa(db: AsyncSession, student_id: int) -> dict:
    # lazyload(course): the default joined Course load cascades into the
    # professor/prerequisite graph. GPA only needs credits, fetched below.
    enrollments = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != None)
        .options(lazyload(StudentEnrollment.course))
    )
    enrollments = list(enrollments.unique().scalars().all())

    # One columns-only query for credits (no entity load -> no relationship cascade).
    course_ids = {e.course_id for e in enrollments}
    credits_map: dict[int, int] = {}
    if course_ids:
        rows = await db.execute(
            select(Course.id, Course.credits).where(Course.id.in_(course_ids))
        )
        credits_map = {cid: cr for cid, cr in rows.all()}

    total_points = 0.0
    total_credits = 0
    total_credits_attempted = 0

    for enrollment in enrollments:
        credits = credits_map.get(enrollment.course_id)
        if credits is None:
            continue

        grade_point = GRADE_POINTS.get(enrollment.grade, 0.0)
        total_points += grade_point * credits
        total_credits_attempted += credits
        if enrollment.grade != "F":
            total_credits += credits

    gpa = total_points / total_credits_attempted if total_credits_attempted > 0 else 0.0

    return {
        "gpa": round(gpa, 2),
        "total_credits_earned": total_credits,
        "total_credits_attempted": total_credits_attempted,
    }


async def get_student_transcript(db: AsyncSession, student_id: int) -> dict:
    # Include both:
    #   (a) completed enrollments with a letter grade (the historical transcript)
    #   (b) in-progress enrollments where ANY grade component has been entered
    #       (so the current semester shows up as soon as the professor enters
    #       a partial / attendance / final score, even before the course ends)
    rows = await db.execute(
        select(StudentEnrollment, Course)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(or_(
            and_(
                StudentEnrollment.status == "completed",
                StudentEnrollment.grade != None,  # noqa: E711
            ),
            and_(
                StudentEnrollment.status.in_(("enrolled", "in_progress")),
                or_(
                    StudentEnrollment.partial_grade != None,  # noqa: E711
                    StudentEnrollment.final_grade != None,    # noqa: E711
                    StudentEnrollment.attendance_grade != None,  # noqa: E711
                ),
            ),
        ))
        .order_by(StudentEnrollment.enrolled_at.desc())
    )

    semesters_dict: dict[str, dict] = {}
    cum_points = 0.0
    cum_earned = 0
    cum_attempted = 0

    for enrollment, course in rows.unique().all():
        # Derive letter from partial+final when both are present; otherwise fall
        # back to the stored letter grade. The derived letter is the source of
        # truth and feeds GPA computation as well.
        partial = float(enrollment.partial_grade) if enrollment.partial_grade is not None else None
        attendance = float(enrollment.attendance_grade) if enrollment.attendance_grade is not None else None
        final = float(enrollment.final_grade) if enrollment.final_grade is not None else None
        total = (partial + (attendance or 0) + final) if (partial is not None and final is not None) else None
        letter = compute_letter_from_total(total) if total is not None else enrollment.grade

        # In-progress = the row was included via branch (b) above — only some
        # components are in and the course hasn't been finalized. These show on
        # the transcript for visibility but don't contribute to GPA / credits.
        is_complete = enrollment.status == "completed" and enrollment.grade is not None

        sem = enrollment.semester
        bucket = semesters_dict.setdefault(
            sem,
            {"courses": [], "points": 0.0, "earned": 0, "attempted": 0, "any_complete": False},
        )

        bucket["courses"].append(
            {
                "id": enrollment.id,
                "course_id": enrollment.course_id,
                "course_code": course.code,
                "course_name": course.name,
                "credits": course.credits,
                "semester": enrollment.semester,
                "partial_grade": partial,
                "attendance_grade": float(enrollment.attendance_grade) if enrollment.attendance_grade is not None else None,
                "final_grade": final,
                "total_grade": total,
                "grade": letter,
                "status": enrollment.status,
                "in_progress": not is_complete,
            }
        )

        if is_complete:
            grade_point = GRADE_POINTS.get(letter, 0.0)
            weighted = grade_point * course.credits
            bucket["points"] += weighted
            bucket["attempted"] += course.credits
            if letter != "F":
                bucket["earned"] += course.credits
            bucket["any_complete"] = True

            cum_points += weighted
            cum_attempted += course.credits
            if letter != "F":
                cum_earned += course.credits

    semesters = [
        {
            "semester": sem,
            "gpa": round(b["points"] / b["attempted"], 2) if b["attempted"] > 0 else 0.0,
            "credits_earned": b["earned"],
            "credits_attempted": b["attempted"],
            "courses": b["courses"],
        }
        for sem, b in semesters_dict.items()
    ]

    cumulative_gpa = (cum_points / cum_attempted) if cum_attempted > 0 else 0.0

    return {
        "cumulative_gpa": round(cumulative_gpa, 2),
        "total_credits_earned": cum_earned,
        "total_credits_attempted": cum_attempted,
        "semesters": semesters,
    }


async def get_degree_progress(db: AsyncSession, student_id: int) -> dict:
    # Columns-only throughout: avoids the joined Course/DegreePlan loads that
    # cascade into the professor/department/prerequisite graph (was ~90s).
    degree_plan_id = (
        await db.execute(
            select(Student.degree_plan_id).where(Student.id == student_id)
        )
    ).scalar_one_or_none()
    if not degree_plan_id:
        raise NotFoundError("No degree plan assigned")

    plan_row = (
        await db.execute(
            select(DegreePlan.name, DegreePlan.total_credits_required).where(
                DegreePlan.id == degree_plan_id
            )
        )
    ).first()
    if not plan_row:
        raise NotFoundError("Degree plan not found")
    plan_name, total_credits_required = plan_row

    plan_courses = (
        await db.execute(
            select(DegreePlanCourse.course_id, DegreePlanCourse.is_elective).where(
                DegreePlanCourse.degree_plan_id == degree_plan_id
            )
        )
    ).all()

    completed_ids = set(
        (
            await db.execute(
                select(StudentEnrollment.course_id)
                .where(StudentEnrollment.student_id == student_id)
                .where(StudentEnrollment.status == "completed")
                .where(StudentEnrollment.grade != "F")
            )
        ).scalars().all()
    )

    in_progress_ids = set(
        (
            await db.execute(
                select(StudentEnrollment.course_id)
                .where(StudentEnrollment.student_id == student_id)
                .where(StudentEnrollment.status == "enrolled")
            )
        ).scalars().all()
    )

    plan_course_ids = [pc_id for pc_id, _ in plan_courses]
    course_map: dict[int, tuple] = {}
    if plan_course_ids:
        rows = await db.execute(
            select(Course.id, Course.code, Course.name, Course.credits).where(
                Course.id.in_(plan_course_ids)
            )
        )
        course_map = {r[0]: r for r in rows.all()}

    # Bulk-fetch all courses referenced by the plan in a single query (avoids
    # N+1 — this used to be a separate SELECT per plan_course inside the loop,
    # which made every student page slow because the sidebar calls this on
    # every navigation).
    plan_course_ids = [pc.course_id for pc in plan_courses]
    courses_rows = await db.execute(
        select(Course).where(Course.id.in_(plan_course_ids))
    )
    courses_by_id = {c.id: c for c in courses_rows.unique().scalars().all()}

    credits_completed = 0
    credits_in_progress = 0
    in_progress = []
    remaining = []

    for pc_id, is_elective in plan_courses:
        row = course_map.get(pc_id)
        if not row:
            continue
        cid, code, name, credits = row
        course_info = {
            "course_id": cid,
            "course_code": code,
            "course_name": name,
            "credits": credits,
            "is_elective": is_elective,
        }
        if pc_id in completed_ids:
            credits_completed += credits
        elif pc_id in in_progress_ids:
            credits_in_progress += credits
            in_progress.append(course_info)
        else:
            remaining.append(course_info)

    percentage = (
        (credits_completed / total_credits_required * 100)
        if total_credits_required > 0
        else 0
    )

    return {
        "degree_plan_name": plan_name,
        "total_credits_required": total_credits_required,
        "credits_completed": credits_completed,
        "credits_in_progress": credits_in_progress,
        "completion_percentage": round(percentage, 1),
        "in_progress_courses": in_progress,
        "remaining_courses": remaining,
    }


async def maybe_mark_graduated(db: AsyncSession, student_id: int) -> bool:
    """
    Flip a student's academic_status from 'active' to 'graduated' when they
    have earned every credit required by their degree plan with a passing GPA.

    Guards:
      1. Only acts when the student is currently 'active' — preserves
         suspended / on_leave / withdrawn / already-graduated statuses.
      2. credits_completed (limited to courses in the degree plan) must reach
         the plan's total_credits_required.
      3. Cumulative GPA must be >= MIN_GRADUATION_GPA.
    """
    student = await db.get(Student, student_id)
    if not student or student.academic_status != "active":
        return False
    if not student.degree_plan_id:
        return False

    plan = await db.get(DegreePlan, student.degree_plan_id)
    if not plan or plan.total_credits_required <= 0:
        return False

    plan_course_rows = await db.execute(
        select(DegreePlanCourse.course_id).where(
            DegreePlanCourse.degree_plan_id == plan.id
        )
    )
    plan_course_ids = {row[0] for row in plan_course_rows.all()}
    if not plan_course_ids:
        return False

    credits_rows = await db.execute(
        select(Course.credits)
        .join(CourseSection, CourseSection.course_id == Course.id)
        .join(StudentEnrollment, StudentEnrollment.section_id == CourseSection.id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != "F")
        .where(Course.id.in_(plan_course_ids))
    )
    credits_completed = sum(row[0] for row in credits_rows.all())
    if credits_completed < plan.total_credits_required:
        return False

    gpa_info = await calculate_gpa(db, student_id)
    if gpa_info["gpa"] < MIN_GRADUATION_GPA:
        return False

    student.academic_status = "graduated"
    await db.commit()
    return True


async def get_financial_summary(db: AsyncSession, student_id: int) -> dict:
    records = await db.execute(
        select(FinancialRecord)
        .where(FinancialRecord.student_id == student_id)
        .order_by(FinancialRecord.created_at.desc())
    )
    records = list(records.unique().scalars().all())

    total_due = sum(float(r.total_amount) for r in records)
    total_paid = sum(float(r.paid_amount) for r in records)

    return {
        "total_due": total_due,
        "total_paid": total_paid,
        "balance": total_due - total_paid,
        "records": records,
    }


async def check_prerequisites(
    db: AsyncSession, student_id: int, course_code: str
) -> dict:
    # Find the course by code
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.unique().scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")

    # Get prerequisites for this course
    from app.models.course import Prerequisite

    prereqs = await db.execute(
        select(Prerequisite).where(Prerequisite.course_id == course.id)
    )
    prereqs = list(prereqs.unique().scalars().all())

    if not prereqs:
        return {
            "course_code": course_code,
            "course_name": course.name,
            "has_prerequisites": False,
            "can_enroll": True,
            "met": [],
            "missing": [],
        }

    # Get student's completed courses
    completed = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade != "F")
    )
    completed_ids = {e.course_id for e in completed.unique().scalars().all()}

    # Bulk-fetch all prereq courses in one query (avoid N+1).
    prereq_course_ids = [p.prerequisite_course_id for p in prereqs]
    prereq_courses_rows = await db.execute(
        select(Course).where(Course.id.in_(prereq_course_ids))
    )
    prereq_courses_by_id = {
        c.id: c for c in prereq_courses_rows.unique().scalars().all()
    }

    met = []
    missing = []
    for prereq in prereqs:
        prereq_course = prereq_courses_by_id.get(prereq.prerequisite_course_id)
        if not prereq_course:
            continue

        info = {"course_id": prereq_course.id, "course_code": prereq_course.code, "course_name": prereq_course.name}
        if prereq.prerequisite_course_id in completed_ids:
            met.append(info)
        else:
            missing.append(info)

    return {
        "course_code": course_code,
        "course_name": course.name,
        "has_prerequisites": True,
        "can_enroll": len(missing) == 0,
        "met": met,
        "missing": missing,
    }


async def register_for_course(
    db: AsyncSession, student_id: int, course_code: str, semester: str
) -> dict:
    # Find the course
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.unique().scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")
    if not course.is_active:
        raise NotFoundError(f"Course '{course_code}' is not currently active")

    # Check if already enrolled
    existing = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(
            StudentEnrollment.section.has(
                (CourseSection.course_id == course.id)
                & CourseSection.semester.has(Semester.name == semester)
            )
        )
        .where(StudentEnrollment.status == "enrolled")
    )
    if existing.unique().scalar_one_or_none():
        return {
            "success": False,
            "error": f"Already enrolled in {course_code} for {semester}.",
        }

    # Check prerequisites
    prereq_result = await check_prerequisites(db, student_id, course_code)
    if prereq_result["has_prerequisites"] and not prereq_result["can_enroll"]:
        missing_names = [m["course_code"] for m in prereq_result["missing"]]
        return {
            "success": False,
            "error": f"Missing prerequisites: {', '.join(missing_names)}.",
        }

    # Look up the section for (course, semester) so the new section_id FK is
    # populated. Old course_id + semester columns are still written for the
    # Step 3b backward-compat window; they will be removed in Step 3c.
    section_result = await db.execute(
        select(CourseSection)
        .join(Semester, Semester.id == CourseSection.semester_id)
        .where(CourseSection.course_id == course.id)
        .where(Semester.name == semester)
    )
    section = section_result.unique().scalars().first()
    if not section:
        return {
            "success": False,
            "error": f"No section of {course_code} is open in {semester}.",
        }

    # Enroll
    enrollment = StudentEnrollment(
        student_id=student_id,
        section_id=section.id,
        status="enrolled",
    )
    db.add(enrollment)
    await db.commit()
    await db.refresh(enrollment)

    return {
        "success": True,
        "enrollment_id": enrollment.id,
        "course_code": course.code,
        "course_name": course.name,
        "semester": semester,
        "credits": course.credits,
    }


async def drop_course(
    db: AsyncSession, student_id: int, course_code: str, semester: str
) -> dict:
    # Find the course
    result = await db.execute(select(Course).where(Course.code == course_code))
    course = result.unique().scalar_one_or_none()
    if not course:
        raise NotFoundError(f"Course with code '{course_code}' not found")

    # Find the enrollment
    enrollment_result = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(
            StudentEnrollment.section.has(
                (CourseSection.course_id == course.id)
                & CourseSection.semester.has(Semester.name == semester)
            )
        )
        .where(StudentEnrollment.status == "enrolled")
    )
    enrollment = enrollment_result.unique().scalar_one_or_none()
    if not enrollment:
        return {
            "success": False,
            "error": f"Not currently enrolled in {course_code} for {semester}.",
        }

    enrollment.status = "withdrawn"
    await db.commit()

    return {
        "success": True,
        "course_code": course.code,
        "course_name": course.name,
        "semester": semester,
        "status": "withdrawn",
    }


async def get_student_schedule(
    db: AsyncSession, student_id: int, semester: str
) -> list[Schedule]:
    enrolled = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(
            StudentEnrollment.section.has(
                CourseSection.semester.has(Semester.name == semester)
            )
        )
        .where(StudentEnrollment.status == "enrolled")
    )
    section_ids = [e.section_id for e in enrolled.unique().scalars().all()]
    if not section_ids:
        return []

    schedules = await db.execute(
        select(Schedule).where(Schedule.section_id.in_(section_ids))
    )
    return list(schedules.unique().scalars().all())


async def get_upcoming_exams(
    db: AsyncSession, student_id: int
) -> list:
    """Get upcoming exams for the student's currently enrolled courses."""
    from datetime import date
    from app.models.exam import Exam

    # Get student's enrolled section IDs
    enrolled = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "enrolled")
    )
    section_ids = [e.section_id for e in enrolled.unique().scalars().all()]
    if not section_ids:
        return []

    # Get exams for those sections that are in the future
    exams = await db.execute(
        select(Exam)
        .where(Exam.section_id.in_(section_ids))
        .where(Exam.exam_date >= date.today())
        .order_by(Exam.exam_date.asc(), Exam.start_time.asc())
    )
    return list(exams.unique().scalars().all())


async def get_student_exams(
    db: AsyncSession, student_id: int, semester: str | None = None
) -> list:
    """Get exams for courses the student is currently enrolled in."""
    from app.models.exam import Exam

    enrolled = await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "enrolled")
    )
    section_ids = [e.section_id for e in enrolled.unique().scalars().all()]
    if not section_ids:
        return []

    query = select(Exam).where(Exam.section_id.in_(section_ids))
    if semester:
        query = query.where(
            Exam.section.has(CourseSection.semester.has(Semester.name == semester))
        )
    query = query.order_by(Exam.exam_date.asc(), Exam.start_time.asc())

    result = await db.execute(query)
    return list(result.unique().scalars().all())
