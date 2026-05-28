"""Attendance service — Flavor A (manual entry, session-by-session)."""
from collections import defaultdict
from datetime import date as _date
from datetime import datetime, timezone

from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.attendance import Attendance
from app.models.course import Course
from app.models.course_section import CourseSection
from app.models.enrollment import StudentEnrollment
from app.models.schedule import Schedule
from app.models.semester import Semester
from app.models.student import Student


VALID_STATUSES = {"present", "absent", "late", "excused"}

_DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _today() -> _date:
    return datetime.now(timezone.utc).date()


def _day_name(d: _date) -> str:
    return _DAY_NAMES[d.weekday()]


async def get_classes_today_for_professor(
    db: AsyncSession, professor_id: int, target_date: _date | None = None,
) -> list[dict]:
    """Sections that meet on the given date and where this professor teaches.
    Returns one row per (section, schedule) so a course with two time slots a
    day shows twice."""
    target = target_date or _today()
    day_name = _day_name(target)

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return []

    rows = await db.execute(
        select(CourseSection, Schedule, Course)
        .join(Course, Course.id == CourseSection.course_id)
        .join(Schedule, Schedule.section_id == CourseSection.id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(Schedule.day_of_week == day_name)
        .where(
            or_(
                Course.instructor_id == professor_id,
                CourseSection.instructor_id == professor_id,
            )
        )
        .order_by(Schedule.start_time)
    )

    out: list[dict] = []
    for section, sched, course in rows.unique().all():
        # count active enrollments
        cnt = (await db.execute(
            select(StudentEnrollment.id)
            .where(StudentEnrollment.section_id == section.id)
            .where(StudentEnrollment.status.in_(("enrolled", "in_progress")))
        )).all()
        out.append({
            "section_id": section.id,
            "course_id": course.id,
            "course_code": course.code,
            "course_name": course.name,
            "section_code": section.section_code,
            "day_of_week": sched.day_of_week,
            "start_time": str(sched.start_time),
            "end_time": str(sched.end_time),
            "room": sched.room,
            "building": sched.building,
            "enrolled_count": len(cnt),
        })
    return out


async def _ensure_professor_owns_section(
    db: AsyncSession, professor_id: int, section_id: int,
) -> CourseSection:
    sec = (await db.execute(
        select(CourseSection)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.id == section_id)
    )).unique().scalar_one_or_none()
    if not sec:
        raise NotFoundError("Section not found.")
    course_instructor_ok = sec.course.instructor_id == professor_id
    section_instructor_ok = sec.instructor_id == professor_id
    if not (course_instructor_ok or section_instructor_ok):
        raise ForbiddenError("You do not teach this section.")
    return sec


async def get_section_roster_with_attendance(
    db: AsyncSession, professor_id: int, section_id: int, session_date: _date,
) -> dict:
    sec = await _ensure_professor_owns_section(db, professor_id, section_id)

    # All active enrollments for the section + student
    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .where(StudentEnrollment.section_id == section_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress")))
        .order_by(StudentEnrollment.id)
    )).unique().scalars().all()

    # Existing attendance for this date
    existing = (await db.execute(
        select(Attendance)
        .where(Attendance.enrollment_id.in_([e.id for e in enrollments]))
        .where(Attendance.session_date == session_date)
    )).unique().scalars().all()
    by_enrollment = {a.enrollment_id: a for a in existing}

    students = []
    for e in enrollments:
        rec = by_enrollment.get(e.id)
        students.append({
            "enrollment_id": e.id,
            "student_id": e.student.id,
            "student_number": e.student.student_number,
            "first_name": e.student.first_name,
            "last_name": e.student.last_name,
            "status": rec.status if rec else "present",  # default present
            "notes": rec.notes if rec else None,
        })

    return {
        "section_id": sec.id,
        "course_code": sec.course.code,
        "course_name": sec.course.name,
        "section_code": sec.section_code,
        "session_date": session_date,
        "students": students,
    }
async def _recompute_attendance_grades_for_section(
    db: AsyncSession, section_id: int,
) -> None:
    """Recompute attendance_grade (0-10) for every enrollment in the section:
    (present + late) / total_sessions * 10. No sessions yet → NULL (no penalty)."""
    enrollments = (await db.execute(
        select(StudentEnrollment).where(StudentEnrollment.section_id == section_id)
    )).unique().scalars().all()
    for e in enrollments:
        records = (await db.execute(
            select(Attendance).where(Attendance.enrollment_id == e.id)
        )).unique().scalars().all()
        total = len(records)
        if total == 0:
            e.attendance_grade = None
        else:
            attended = sum(1 for r in records if r.status in ("present", "late"))
            e.attendance_grade = round(attended / total * 10, 2)

async def save_attendance(
    db: AsyncSession,
    professor_id: int,
    professor_user_id: int,
    section_id: int,
    session_date: _date,
    entries: list[dict],
) -> int:
    """Upsert attendance records for a section on a given date.
    Returns the number of saved rows."""
    await _ensure_professor_owns_section(db, professor_id, section_id)

    # Validate enrollments belong to this section
    enrollment_ids = [e["enrollment_id"] for e in entries]
    valid_ids = {row[0] for row in (await db.execute(
        select(StudentEnrollment.id)
        .where(StudentEnrollment.section_id == section_id)
        .where(StudentEnrollment.id.in_(enrollment_ids))
    )).all()}
    invalid = [e for e in entries if e["enrollment_id"] not in valid_ids]
    if invalid:
        raise BadRequestError(
            f"{len(invalid)} enrollment_id(s) don't belong to this section."
        )

    for e in entries:
        db.add(Attendance(
            enrollment_id=e["enrollment_id"],
            session_date=session_date,
            status=e["status"],
            notes=e.get("notes"),
            recorded_by_user_id=professor_user_id,
        ))
    await db.flush()
    await _recompute_attendance_grades_for_section(db, section_id)
    await db.commit()
    return len(entries)



# ── Student-facing ────────────────────────────────────────────────────────


async def get_student_attendance_summary(
    db: AsyncSession, student_id: int,
) -> list[dict]:
    """Per-course attendance summary across the student's enrollments."""
    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(
            selectinload(StudentEnrollment.section).selectinload(CourseSection.course)
        )
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()
    if not enrollments:
        return []

    enrollment_ids = [e.id for e in enrollments]
    records = (await db.execute(
        select(Attendance).where(Attendance.enrollment_id.in_(enrollment_ids))
    )).unique().scalars().all()

    by_enrollment: dict[int, list[Attendance]] = defaultdict(list)
    for r in records:
        by_enrollment[r.enrollment_id].append(r)

    # Aggregate by course
    by_course: dict[int, dict] = {}
    for e in enrollments:
        if not e.section or not e.section.course:
            continue
        c = e.section.course
        bucket = by_course.setdefault(c.id, {
            "course_id": c.id, "course_code": c.code, "course_name": c.name,
            "total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0,
        })
        for r in by_enrollment.get(e.id, []):
            bucket["total"] += 1
            if r.status in bucket:
                bucket[r.status] += 1

    out: list[dict] = []
    for b in by_course.values():
        attended = b["present"] + b["late"]  # late still counts as attended
        pct = (attended / b["total"] * 100.0) if b["total"] > 0 else 100.0
        out.append({
            "course_id": b["course_id"],
            "course_code": b["course_code"],
            "course_name": b["course_name"],
            "total_sessions": b["total"],
            "present": b["present"],
            "absent": b["absent"],
            "late": b["late"],
            "excused": b["excused"],
            "attendance_pct": round(pct, 1),
        })
    out.sort(key=lambda x: x["course_code"])
    return out


async def get_student_attendance_for_course(
    db: AsyncSession, student_id: int, course_id: int,
) -> dict:
    enrollment = (await db.execute(
        select(StudentEnrollment)
        .options(
            selectinload(StudentEnrollment.section).selectinload(CourseSection.course)
        )
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(CourseSection.course_id == course_id)
        .order_by(StudentEnrollment.id.desc())
    )).unique().scalars().first()
    if not enrollment:
        raise NotFoundError("You are not enrolled in this course.")

    records = (await db.execute(
        select(Attendance)
        .where(Attendance.enrollment_id == enrollment.id)
        .order_by(Attendance.session_date.desc())
    )).unique().scalars().all()
    course = enrollment.section.course
    return {
        "course_id": course.id,
        "course_code": course.code,
        "course_name": course.name,
        "sessions": [
            {"session_date": r.session_date, "status": r.status, "notes": r.notes}
            for r in records
        ],
    }
