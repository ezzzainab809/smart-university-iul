"""Professor service layer."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.enrollment import StudentEnrollment
from app.models.enums import EnrollmentStatus, Grade, SemesterType, format_semester
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa, maybe_mark_graduated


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
    """Get courses taught by a professor, optionally filtered by semester."""
    query = select(Course).where(Course.instructor_id == professor_id)
    if semester:
        query = query.where(Course.semester_offered == semester.value)
    result = await db.execute(query)
    # Course has lazy="joined" relationships; dedupe the joined rows.
    return list(result.unique().scalars().all())


async def get_course_students(
    db: AsyncSession,
    course_id: int,
    semester: SemesterType,
) -> list[dict]:
    """Get students enrolled in a course for a given semester."""
    enrollments = await db.execute(
        select(StudentEnrollment)
        .options(selectinload(StudentEnrollment.student))
        .where(StudentEnrollment.course_id == course_id)
        .where(StudentEnrollment.semester == semester.value)
    )
    enrollments = list(enrollments.scalars().all())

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
    db: AsyncSession, enrollment_id: int, grade: Grade
) -> StudentEnrollment:
    """Update a student's grade for an enrollment."""
    result = await db.execute(
        select(StudentEnrollment).where(StudentEnrollment.id == enrollment_id)
    )
    enrollment = result.unique().scalar_one_or_none()
    if not enrollment:
        raise NotFoundError("Enrollment not found")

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
    term: SemesterType,
    year: int,
) -> list[dict]:
    """Get teaching schedule for a professor in a given term + year.

    Courses are filtered by the bare term (``courses.semester_offered`` is
    term-only, e.g. 'Spring'); schedule rows are filtered by the year-qualified
    label (``schedules.semester``, e.g. 'Spring 2026').
    """
    courses = await get_professor_courses(db, professor_id, term)

    from app.models.schedule import Schedule

    semester_label = format_semester(term, year)
    schedules = []
    for course in courses:
        course_schedules = await db.execute(
            select(Schedule)
            .where(Schedule.course_id == course.id)
            .where(Schedule.semester == semester_label)
        )
        for sched in course_schedules.unique().scalars():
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
