"""Professor service layer."""

from datetime import date as date_cls, time as time_cls
from decimal import Decimal

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.course import Course
from app.models.course_offered_season import CourseOfferedSeason
from app.models.course_section import CourseSection
from app.models.enrollment import StudentEnrollment
from app.models.exam import Exam
from app.models.semester import Semester
from app.models.enums import EnrollmentStatus, ExamType, Grade, SemesterType
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa, maybe_mark_graduated

# Option A grade mapping: which enrollment column an exam's score writes into,
# and that component's max points. Only midterm/final feed the grade; quiz and
# practical exams can be scheduled but don't map to a graded component.
EXAM_GRADE_COMPONENT: dict[str, tuple[str, int]] = {
    ExamType.MIDTERM.value: ("partial_grade", 30),
    ExamType.FINAL.value: ("final_grade", 60),
}

# Standard 100-point → letter scale. Used to auto-set the enrollment's letter
# grade once both Partial and Final are entered (i.e. total_grade is complete).
_LETTER_CUTOFFS: list[tuple[float, Grade]] = [
    (97, Grade.A_PLUS), (93, Grade.A), (90, Grade.A_MINUS),
    (87, Grade.B_PLUS), (83, Grade.B), (80, Grade.B_MINUS),
    (77, Grade.C_PLUS), (73, Grade.C), (70, Grade.C_MINUS),
    (67, Grade.D_PLUS), (63, Grade.D), (60, Grade.D_MINUS),
]


def _letter_from_total(total: float) -> str:
    for cutoff, grade in _LETTER_CUTOFFS:
        if total >= cutoff:
            return grade.value
    return Grade.F.value


async def get_professor_profile(db: AsyncSession, professor_id: int) -> Professor:
    """Get professor by ID."""
    result = await db.execute(
        select(Professor)
        .options(selectinload(Professor.department))
        .where(Professor.id == professor_id)
    )
    professor = result.scalar_one_or_none()
    if not professor:
        raise NotFoundError("Professor profile not found")
    return professor


async def get_professor_by_user_id(db: AsyncSession, user_id: int) -> Professor:
    """Get professor by user ID (joined via the shared faculty_member row)."""
    result = await db.execute(
        select(Professor)
        .join(FacultyMember, Professor.faculty_member_id == FacultyMember.id)
        .options(selectinload(Professor.department))
        .where(FacultyMember.user_id == user_id)
    )
    professor = result.scalar_one_or_none()
    if not professor:
        raise NotFoundError("Professor profile not found")
    return professor


async def get_professor_courses(
    db: AsyncSession,
    professor_id: int,
    semester: SemesterType | None = None,
) -> list[Course]:
    """Courses the professor is teaching in the current semester.

    'Teaching' means: the professor is the section's instructor in the current
    semester, OR they are the course's catalog default instructor and a
    section exists in the current semester.
    The `semester` argument is accepted for backward compat but ignored — the
    page always shows the current semester's courses now.
    """
    from sqlalchemy import or_
    from app.models.course_section import CourseSection
    from app.models.semester import Semester

    del semester  # ignored; we always use is_current

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return []

    result = await db.execute(
        select(Course)
        .distinct()
        .join(CourseSection, CourseSection.course_id == Course.id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(
            or_(
                Course.instructor_id == professor_id,
                CourseSection.instructor_id == professor_id,
            )
        )
    )
    return list(result.unique().scalars().all())

async def get_course_students(
    db: AsyncSession,
    course_id: int,
    semester: SemesterType,
) -> list[dict]:
    """Students enrolled in this course in the CURRENT semester.
    The `semester` argument is accepted for backward compat but ignored —
    we always use the current semester to match the My Courses page."""
    del semester  # unused

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return []

    enrollments = await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .where(CourseSection.course_id == course_id)
        .where(CourseSection.semester_id == current_sem.id)
    )
    enrollments = list(enrollments.unique().scalars().all())

    students = []
    for enrollment in enrollments:
        student = enrollment.student
        students.append({
            "enrollment_id": enrollment.id,
            "student_id": student.id,
            "student_number": student.student_number,
            "first_name": student.first_name,
            "last_name": student.last_name,
            "grade": enrollment.grade,
            "status": enrollment.status,
        })
    return students




async def update_student_grade(
    db: AsyncSession, enrollment_id: int, grade: Grade,
    professor_id: int | None = None,
) -> StudentEnrollment:
    """Update a student's grade for an enrollment.

    When ``professor_id`` is given, the update is scope-bound (part of the
    Permission Firewall): the professor must teach the section — or the course —
    of that enrollment, otherwise the update is forbidden. The check runs here,
    in deterministic server-side code, so neither the web client nor the AI
    agent can grade a student in a course the professor does not teach.
    """
    result = await db.execute(
        select(StudentEnrollment).where(StudentEnrollment.id == enrollment_id)
    )
    enrollment = result.scalar_one_or_none()
    if not enrollment:
        raise NotFoundError("Enrollment not found")

    if professor_id is not None:
        section = (await db.execute(
            select(CourseSection).where(CourseSection.id == enrollment.section_id)
        )).scalar_one_or_none()
        owns = bool(section and section.instructor_id == professor_id)
        if not owns and section is not None:
            course = await db.get(Course, section.course_id)
            owns = bool(course and course.instructor_id == professor_id)
        if not owns:
            raise ForbiddenError(
                "You can only grade students in a course you teach."
            )

    enrollment.grade = grade.value
    if grade != Grade.INCOMPLETE and grade != Grade.WITHDRAWN:
        enrollment.status = EnrollmentStatus.COMPLETED.value

    await db.commit()
    await db.refresh(enrollment)

    if enrollment.status == EnrollmentStatus.COMPLETED.value:
        await maybe_mark_graduated(db, enrollment.student_id)

    return enrollment


async def get_student_academic_info(
    db: AsyncSession, student_id: int
) -> dict:
    """Get academic information for a student (GPA, progress, etc.)."""
    result = await db.execute(
        select(Student).where(Student.id == student_id)
    )
    student = result.scalar_one_or_none()
    if not student:
        raise NotFoundError("Student not found")

    gpa_info = await calculate_gpa(db, student_id)

    return {
        "student_id": student.id,
        "student_number": student.student_number,
        "first_name": student.first_name,
        "last_name": student.last_name,
        "department": student.department.name if student.department else None,
        "enrollment_year": student.enrollment_year,
        "gpa": gpa_info["gpa"],
        "total_credits_earned": gpa_info["total_credits_earned"],
        "total_credits_attempted": gpa_info["total_credits_attempted"],
    }


async def get_professor_schedule(
    db: AsyncSession,
    professor_id: int,
    semester: SemesterType | None = None,
) -> list[dict]:
    """Teaching schedule for the professor in the CURRENT semester.
    The `semester` argument is accepted for backward compat but ignored."""
    del semester
    from app.models.schedule import Schedule

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return []

    # Schedules for all sections in the current semester where this
    # professor is either the section instructor or the course's catalog
    # instructor (matches the My Courses filter).
    from sqlalchemy import or_
    rows = await db.execute(
        select(Schedule, Course)
        .join(CourseSection, CourseSection.id == Schedule.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(
            or_(
                Course.instructor_id == professor_id,
                CourseSection.instructor_id == professor_id,
            )
        )
        .order_by(Schedule.day_of_week, Schedule.start_time)
    )

    schedules = []
    for sched, course in rows.unique().all():
        schedules.append({
            "course_code": course.code,
            "course_name": course.name,
            "day_of_week": sched.day_of_week,
            "start_time": str(sched.start_time),
            "end_time": str(sched.end_time),
            "room": sched.room,
            "building": sched.building,
        })
    return schedules

async def get_professor_dashboard(db: AsyncSession, professor_id: int) -> dict:
    """Aggregate everything the professor dashboard needs:
    current semester, headline stats, today's classes, and at-risk students."""
    from collections import defaultdict
    from sqlalchemy import or_
    from app.models.attendance import Attendance
    from app.services.attendance_service import get_classes_today_for_professor

    empty = {
        "current_semester": None,
        "stats": {"courses": 0, "students": 0, "avg_attendance_pct": None},
        "today_classes": [],
        "at_risk": [],
    }

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    if current_sem is None:
        return empty

    # Sections this professor teaches in the current semester
    sections = (await db.execute(
        select(CourseSection)
        .join(Course, Course.id == CourseSection.course_id)
        .options(selectinload(CourseSection.course))
        .where(CourseSection.semester_id == current_sem.id)
        .where(or_(
            CourseSection.instructor_id == professor_id,
            Course.instructor_id == professor_id,
        ))
    )).unique().scalars().all()

    section_ids = [s.id for s in sections]
    course_ids = {s.course_id for s in sections}
    if not section_ids:
        return {**empty, "current_semester": current_sem.name}

    # Enrollments in those sections + their students/courses
    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(
            selectinload(StudentEnrollment.student),
            selectinload(StudentEnrollment.section).selectinload(CourseSection.course),
        )
        .where(StudentEnrollment.section_id.in_(section_ids))
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    # Attendance records grouped by enrollment
    enrollment_ids = [e.id for e in enrollments]
    att_rows = []
    if enrollment_ids:
        att_rows = (await db.execute(
            select(Attendance).where(Attendance.enrollment_id.in_(enrollment_ids))
        )).unique().scalars().all()
    att_by_enr: dict[int, list] = defaultdict(list)
    for a in att_rows:
        att_by_enr[a.enrollment_id].append(a)

    student_ids = {e.student_id for e in enrollments}
    pcts: list[float] = []
    at_risk: list[dict] = []

    for e in enrollments:
        recs = att_by_enr.get(e.id, [])
        att_pct = None
        if recs:
            attended = sum(1 for r in recs if r.status in ("present", "late"))
            att_pct = round(attended / len(recs) * 100, 1)
            pcts.append(att_pct)

        total_grade = float(e.total_grade) if e.total_grade is not None else None

        reasons = []
        if att_pct is not None and att_pct < 75:
            reasons.append(f"attendance {att_pct:.0f}%")
        if total_grade is not None and total_grade < 60:
            reasons.append(f"grade {total_grade:.0f}/100")

        if reasons:
            course = e.section.course if e.section else None
            at_risk.append({
                "student_id": e.student.id,
                "student_name": f"{e.student.first_name} {e.student.last_name}",
                "student_number": e.student.student_number,
                "course_code": course.code if course else None,
                "attendance_pct": att_pct,
                "total_grade": total_grade,
                "reason": ", ".join(reasons),
            })

    avg_attendance = round(sum(pcts) / len(pcts), 1) if pcts else None
    today_classes = await get_classes_today_for_professor(db, professor_id)

    return {
        "current_semester": current_sem.name,
        "stats": {
            "courses": len(course_ids),
            "students": len(student_ids),
            "avg_attendance_pct": avg_attendance,
        },
        "today_classes": today_classes,
        "at_risk": at_risk,
    }


# ─── Exams (professor-scoped) ───────────────────────────────────────────────


def _exam_to_dict(
    exam: Exam, enrollments: list[StudentEnrollment] | None = None
) -> dict:
    course = exam.section.course if exam.section else None
    component = EXAM_GRADE_COMPONENT.get(exam.exam_type, (None, None))
    base = {
        "id": exam.id,
        "section_id": exam.section_id,
        "course_id": course.id if course else None,
        "course_code": course.code if course else None,
        "course_name": course.name if course else None,
        "exam_type": exam.exam_type,
        "exam_date": str(exam.exam_date),
        "start_time": str(exam.start_time),
        "end_time": str(exam.end_time),
        "location": exam.location,
        "grade_component": component[0],
        "max_score": component[1],
        "enrolled_count": None,
        "graded_count": None,
        "average_score": None,
    }
    if enrollments is None:
        return base
    base["enrolled_count"] = len(enrollments)
    col = component[0]
    if col is None:
        return base  # quiz/practical: schedule-only, no grade summary
    scores = [float(getattr(e, col)) for e in enrollments if getattr(e, col) is not None]
    base["graded_count"] = len(scores)
    base["average_score"] = round(sum(scores) / len(scores), 2) if scores else None
    return base


async def _current_semester(db: AsyncSession) -> Semester | None:
    return (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()


async def _prof_section_for_course(
    db: AsyncSession, professor_id: int, course_id: int, current_sem_id: int
) -> CourseSection | None:
    """The professor's section of a course in the current semester (as section
    instructor or the course's catalog instructor)."""
    return (await db.execute(
        select(CourseSection)
        .join(Course, Course.id == CourseSection.course_id)
        .where(CourseSection.semester_id == current_sem_id)
        .where(CourseSection.course_id == course_id)
        .where(or_(
            CourseSection.instructor_id == professor_id,
            Course.instructor_id == professor_id,
        ))
    )).unique().scalars().first()


async def _load_prof_exam(db: AsyncSession, professor_id: int, exam_id: int) -> Exam:
    """Load an exam, guaranteeing it belongs to a course this professor teaches."""
    exam = (await db.execute(
        select(Exam)
        .options(selectinload(Exam.section).selectinload(CourseSection.course))
        .where(Exam.id == exam_id)
    )).unique().scalar_one_or_none()
    if exam is None:
        raise NotFoundError("Exam not found")
    section = exam.section
    course = section.course if section else None
    teaches = bool(section) and (
        section.instructor_id == professor_id
        or (course is not None and course.instructor_id == professor_id)
    )
    if not teaches:
        raise ForbiddenError("You don't teach this exam's course.")
    return exam


def _parse_date(value: str) -> date_cls:
    try:
        return date_cls.fromisoformat(value)
    except ValueError:
        raise BadRequestError(f"Invalid date '{value}'. Use YYYY-MM-DD.")


def _parse_time(value: str) -> time_cls:
    try:
        return time_cls.fromisoformat(value)
    except ValueError:
        raise BadRequestError(f"Invalid time '{value}'. Use HH:MM.")


async def _assert_no_duplicate_gradable_exam(
    db: AsyncSession, section_id: int, exam_type: str, exclude_id: int | None = None
) -> None:
    """A section may hold only one Partial and one Final exam, since each maps
    to a single grade column. Quizzes/practicals (schedule-only) may repeat."""
    if exam_type not in EXAM_GRADE_COMPONENT:
        return
    query = (
        select(Exam.id)
        .where(Exam.section_id == section_id)
        .where(Exam.exam_type == exam_type)
    )
    if exclude_id is not None:
        query = query.where(Exam.id != exclude_id)
    if (await db.execute(query.limit(1))).first() is not None:
        label = "Partial" if exam_type == ExamType.MIDTERM.value else "Final"
        raise BadRequestError(
            f"A {label} exam is already scheduled for this course. "
            f"Edit or delete the existing one instead."
        )


async def list_professor_exams(db: AsyncSession, professor_id: int) -> list[dict]:
    """All exams for the professor's current-semester courses."""
    current_sem = await _current_semester(db)
    if current_sem is None:
        return []
    sections = (await db.execute(
        select(CourseSection)
        .join(Course, Course.id == CourseSection.course_id)
        .where(CourseSection.semester_id == current_sem.id)
        .where(or_(
            CourseSection.instructor_id == professor_id,
            Course.instructor_id == professor_id,
        ))
    )).unique().scalars().all()
    section_ids = [s.id for s in sections]
    if not section_ids:
        return []
    exams = (await db.execute(
        select(Exam)
        .options(selectinload(Exam.section).selectinload(CourseSection.course))
        .where(Exam.section_id.in_(section_ids))
        .order_by(Exam.exam_date, Exam.start_time)
    )).unique().scalars().all()

    # Bulk-fetch enrollments for every section that has an exam so each card
    # can show "X / Y graded · avg Z" without a per-exam round-trip.
    exam_section_ids = list({e.section_id for e in exams})
    enrollments = (await db.execute(
        select(StudentEnrollment)
        .where(StudentEnrollment.section_id.in_(exam_section_ids))
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()
    by_section: dict[int, list[StudentEnrollment]] = {}
    for e in enrollments:
        by_section.setdefault(e.section_id, []).append(e)

    return [_exam_to_dict(e, by_section.get(e.section_id, [])) for e in exams]


async def create_professor_exam(
    db: AsyncSession,
    professor_id: int,
    *,
    course_id: int,
    exam_type: str,
    exam_date: str,
    start_time: str,
    end_time: str,
    location: str | None = None,
) -> dict:
    if exam_type not in {t.value for t in ExamType}:
        raise BadRequestError(f"Invalid exam type: {exam_type}")
    current_sem = await _current_semester(db)
    if current_sem is None:
        raise BadRequestError("No current semester is set.")
    section = await _prof_section_for_course(db, professor_id, course_id, current_sem.id)
    if section is None:
        raise ForbiddenError("You don't teach this course this semester.")

    await _assert_no_duplicate_gradable_exam(db, section.id, exam_type)

    ed, st, et = _parse_date(exam_date), _parse_time(start_time), _parse_time(end_time)
    if et <= st:
        raise BadRequestError("End time must be after start time.")

    exam = Exam(
        section_id=section.id,
        exam_type=exam_type,
        exam_date=ed,
        start_time=st,
        end_time=et,
        location=(location or None),
    )
    db.add(exam)
    await db.commit()
    return _exam_to_dict(await _load_prof_exam(db, professor_id, exam.id))


async def update_professor_exam(
    db: AsyncSession,
    professor_id: int,
    exam_id: int,
    *,
    exam_type: str | None = None,
    exam_date: str | None = None,
    start_time: str | None = None,
    end_time: str | None = None,
    location: str | None = None,
) -> dict:
    exam = await _load_prof_exam(db, professor_id, exam_id)
    if exam_type is not None:
        if exam_type not in {t.value for t in ExamType}:
            raise BadRequestError(f"Invalid exam type: {exam_type}")
        await _assert_no_duplicate_gradable_exam(
            db, exam.section_id, exam_type, exclude_id=exam.id
        )
        exam.exam_type = exam_type
    if exam_date is not None:
        exam.exam_date = _parse_date(exam_date)
    if start_time is not None:
        exam.start_time = _parse_time(start_time)
    if end_time is not None:
        exam.end_time = _parse_time(end_time)
    if location is not None:
        exam.location = location or None
    if exam.end_time <= exam.start_time:
        raise BadRequestError("End time must be after start time.")
    await db.commit()
    return _exam_to_dict(await _load_prof_exam(db, professor_id, exam_id))


async def delete_professor_exam(db: AsyncSession, professor_id: int, exam_id: int) -> None:
    exam = await _load_prof_exam(db, professor_id, exam_id)
    await db.delete(exam)
    await db.commit()


async def get_exam_grade_sheet(db: AsyncSession, professor_id: int, exam_id: int) -> dict:
    """Roster for an exam plus each student's current score in the exam's
    grade component (partial_grade for Partial, final_grade for Final)."""
    exam = await _load_prof_exam(db, professor_id, exam_id)
    component = EXAM_GRADE_COMPONENT.get(exam.exam_type)
    if component is None:
        raise BadRequestError(
            f"{exam.exam_type} exams aren't graded — only Partial and Final hold a grade."
        )
    col, max_score = component

    enrollments = (await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .where(StudentEnrollment.section_id == exam.section_id)
        .where(StudentEnrollment.status.in_(("enrolled", "in_progress", "completed")))
    )).unique().scalars().all()

    course = exam.section.course if exam.section else None
    students = []
    for e in enrollments:
        val = getattr(e, col)
        students.append({
            "enrollment_id": e.id,
            "student_id": e.student.id,
            "student_number": e.student.student_number,
            "first_name": e.student.first_name,
            "last_name": e.student.last_name,
            "score": float(val) if val is not None else None,
        })
    students.sort(key=lambda s: ((s["last_name"] or "").lower(), (s["first_name"] or "").lower()))

    return {
        "exam_id": exam.id,
        "course_code": course.code if course else None,
        "course_name": course.name if course else None,
        "exam_type": exam.exam_type,
        "grade_component": col,
        "max_score": max_score,
        "students": students,
    }


async def save_exam_grades(
    db: AsyncSession, professor_id: int, exam_id: int, entries: list[dict]
) -> dict:
    """Write each student's score into the exam's grade component. Scores are
    capped at the component max; passing null clears the score."""
    exam = await _load_prof_exam(db, professor_id, exam_id)
    component = EXAM_GRADE_COMPONENT.get(exam.exam_type)
    if component is None:
        raise BadRequestError(
            f"{exam.exam_type} exams aren't graded — only Partial and Final hold a grade."
        )
    col, max_score = component

    by_id = {
        e.id: e
        for e in (await db.execute(
            select(StudentEnrollment).where(StudentEnrollment.section_id == exam.section_id)
        )).unique().scalars().all()
    }

    touched: list[StudentEnrollment] = []
    for entry in entries:
        enr = by_id.get(entry.get("enrollment_id"))
        if enr is None:
            raise BadRequestError(
                f"Enrollment {entry.get('enrollment_id')} is not in this exam's course."
            )
        score = entry.get("score")
        if score is None:
            setattr(enr, col, None)
        else:
            try:
                val = Decimal(str(score))
            except Exception:
                raise BadRequestError(f"Invalid score: {score!r}")
            if val < 0 or val > max_score:
                raise BadRequestError(f"Score must be between 0 and {max_score}.")
            setattr(enr, col, val)
        touched.append(enr)

    await db.commit()
    await _sync_letter_grades(db, touched)
    return await get_exam_grade_sheet(db, professor_id, exam_id)


async def _sync_letter_grades(
    db: AsyncSession, enrollments: list[StudentEnrollment]
) -> None:
    """Once both Partial and Final are entered (total_grade is computed by the
    DB), derive the letter grade and mark the enrollment completed. While the
    total is still incomplete, leave any existing letter grade untouched."""
    graduated_students: set[int] = set()
    changed = False
    for enr in enrollments:
        # total_grade is a DB-generated column — reload it after the commit.
        await db.refresh(enr, attribute_names=["total_grade"])
        if enr.total_grade is None:
            continue
        enr.grade = _letter_from_total(float(enr.total_grade))
        enr.status = EnrollmentStatus.COMPLETED.value
        graduated_students.add(enr.student_id)
        changed = True

    if changed:
        await db.commit()
        for student_id in graduated_students:
            await maybe_mark_graduated(db, student_id)
