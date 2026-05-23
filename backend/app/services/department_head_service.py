"""Department Head service layer."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.enums import EnrollmentStatus
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa


async def get_department_head_by_user_id(
    db: AsyncSession, user_id: int
) -> DepartmentHead:
    """Get department head by user ID (joined via shared faculty_member row)."""
    result = await db.execute(
        select(DepartmentHead)
        .join(FacultyMember, DepartmentHead.faculty_member_id == FacultyMember.id)
        .options(selectinload(DepartmentHead.department))
        .where(FacultyMember.user_id == user_id)
    )
    dept_head = result.scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head profile not found")
    return dept_head


async def get_department_statistics(
    db: AsyncSession, department_id: int
) -> dict:
    """Get statistics for a department."""
    # Count professors
    prof_count = await db.execute(
        select(func.count(Professor.id)).where(
            Professor.department_id == department_id
        )
    )
    professor_count = prof_count.scalar() or 0

    # Count students
    student_count = await db.execute(
        select(func.count(Student.id)).where(
            Student.department_id == department_id
        )
    )
    student_count_result = student_count.scalar() or 0

    # Count courses
    course_count = await db.execute(
        select(func.count(Course.id)).where(
            Course.department_id == department_id
        )
    )
    course_count_result = course_count.scalar() or 0

    # Calculate average GPA for department students
    from app.models.enrollment import StudentEnrollment

    enrolled_students = await db.execute(
        select(Student.id).where(Student.department_id == department_id)
    )
    student_ids = [s[0] for s in enrolled_students.all()]

    total_gpa = 0.0
    gpa_count = 0
    for student_id in student_ids:
        try:
            gpa_info = await calculate_gpa(db, student_id)
            total_gpa += gpa_info["gpa"]
            gpa_count += 1
        except Exception:
            continue

    avg_gpa = total_gpa / gpa_count if gpa_count > 0 else 0.0

    # Count currently enrolled students
    enrollment_count = await db.execute(
        select(func.count(StudentEnrollment.id))
        .where(StudentEnrollment.status == EnrollmentStatus.ENROLLED.value)
        .join(Course)
        .where(Course.department_id == department_id)
    )
    enrollment_count_result = enrollment_count.scalar() or 0

    return {
        "professor_count": professor_count,
        "student_count": student_count_result,
        "course_count": course_count_result,
        "average_gpa": round(avg_gpa, 2),
        "current_enrollment_count": enrollment_count_result,
    }


async def get_department_professors(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """Get all professors in a department."""
    result = await db.execute(
        select(Professor)
        .options(selectinload(Professor.department))
        .where(Professor.department_id == department_id)
    )
    professors = list(result.scalars().all())

    return [
        {
            "id": p.id,
            "employee_id": p.employee_id,
            "first_name": p.first_name,
            "last_name": p.last_name,
            "title": p.title,
            "specialization": p.specialization,
            "email": p.user.email if p.user else None,
        }
        for p in professors
    ]


async def get_department_courses(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """Get all courses offered by a department."""
    result = await db.execute(
        select(Course)
        .options(selectinload(Course.instructor))
        .where(Course.department_id == department_id)
    )
    courses = list(result.scalars().all())

    return [
        {
            "id": c.id,
            "code": c.code,
            "name": c.name,
            "credits": c.credits,
            "offered_seasons": [s.season for s in (c.offered_seasons or [])],
            "instructor": (
                f"{c.instructor.first_name} {c.instructor.last_name}"
                if c.instructor
                else None
            ),
            "is_active": c.is_active,
        }
        for c in courses
    ]


async def get_department_students(
    db: AsyncSession, department_id: int
) -> list[dict]:
    """Get all students in a department."""
    result = await db.execute(
        select(Student)
        .options(selectinload(Student.department))
        .where(Student.department_id == department_id)
    )
    students = list(result.scalars().all())

    students_data = []
    for student in students:
        gpa_info = await calculate_gpa(db, student.id)
        students_data.append({
            "id": student.id,
            "student_number": student.student_number,
            "first_name": student.first_name,
            "last_name": student.last_name,
            "enrollment_year": student.enrollment_year,
            "gpa": gpa_info["gpa"],
            "credits_earned": gpa_info["total_credits_earned"],
        })

    return students_data


async def create_department_announcement(
    db: AsyncSession,
    department_id: int,
    title: str,
    content: str,
    priority: str = "normal",
) -> dict:
    """Create a department-level announcement."""
    from app.models.announcement import Announcement

    announcement = Announcement(
        title=title,
        content=content,
        department_id=department_id,
        priority=priority,
        is_active=True,
    )
    db.add(announcement)
    await db.commit()
    await db.refresh(announcement)

    return {
        "id": announcement.id,
        "title": announcement.title,
        "content": announcement.content,
        "priority": announcement.priority,
        "created_at": announcement.created_at,
    }
