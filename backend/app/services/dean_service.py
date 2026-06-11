"""Dean service layer."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError
from app.models.department import Department
from app.models.department_head import DepartmentHead
from app.models.dean import Dean
from app.models.enums import EnrollmentStatus
from app.models.faculty import Faculty
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.services.student_service import calculate_gpa


async def get_dean_by_user_id(db: AsyncSession, user_id: int) -> Dean:
    """Get dean by user ID (joined via the shared faculty_member row)."""
    result = await db.execute(
        select(Dean)
        .join(FacultyMember, Dean.faculty_member_id == FacultyMember.id)
        .options(selectinload(Dean.faculty))
        .where(FacultyMember.user_id == user_id)
    )
    dean = result.scalar_one_or_none()
    if not dean:
        raise NotFoundError("Dean profile not found")
    return dean


async def get_faculty_statistics(db: AsyncSession, faculty_id: int) -> dict:
    """Get statistics for a faculty."""
    # Get all departments in the faculty
    departments = await db.execute(
        select(Department.id).where(Department.faculty_id == faculty_id)
    )
    department_ids = [d[0] for d in departments.all()]

    if not department_ids:
        return {
            "department_count": 0,
            "professor_count": 0,
            "student_count": 0,
            "course_count": 0,
            "average_gpa": 0.0,
        }

    # Count professors across all departments
    prof_count = await db.execute(
        select(func.count(Professor.id)).where(
            Professor.department_id.in_(department_ids)
        )
    )
    professor_count = prof_count.scalar() or 0

    # Count students across all departments
    student_count = await db.execute(
        select(func.count(Student.id)).where(
            Student.department_id.in_(department_ids)
        )
    )
    student_count_result = student_count.scalar() or 0

    # Count courses across all departments
    from app.models.course import Course

    course_count = await db.execute(
        select(func.count(Course.id)).where(
            Course.department_id.in_(department_ids)
        )
    )
    course_count_result = course_count.scalar() or 0

    # Calculate average GPA for faculty students
    enrolled_students = await db.execute(
        select(Student.id).where(Student.department_id.in_(department_ids))
    )
    student_ids = [s[0] for s in enrolled_students.all()]

    total_gpa = 0.0
    gpa_count = 0
    for student_id in student_ids[:100]:  # Limit for performance
        try:
            gpa_info = await calculate_gpa(db, student_id)
            total_gpa += gpa_info["gpa"]
            gpa_count += 1
        except Exception:
            continue

    avg_gpa = total_gpa / gpa_count if gpa_count > 0 else 0.0

    # Count currently enrolled students
    from app.models.enrollment import StudentEnrollment

    enrollment_count = await db.execute(
        select(func.count(StudentEnrollment.id))
        .where(StudentEnrollment.status == EnrollmentStatus.ENROLLED.value)
        .join(Course)
        .where(Course.department_id.in_(department_ids))
    )
    enrollment_count_result = enrollment_count.scalar() or 0

    return {
        "department_count": len(department_ids),
        "professor_count": professor_count,
        "student_count": student_count_result,
        "course_count": course_count_result,
        "average_gpa": round(avg_gpa, 2),
        "current_enrollment_count": enrollment_count_result,
    }


async def get_faculty_departments(
    db: AsyncSession, faculty_id: int
) -> list[dict]:
    """Get all departments in a faculty."""
    result = await db.execute(
        select(Department)
        .options(
            selectinload(Department.head),
            selectinload(Department.professors),
        )
        .where(Department.faculty_id == faculty_id)
    )
    departments = list(result.scalars().all())

    # Get student and course counts for each department
    department_data = []
    for dept in departments:
        student_count = await db.execute(
            select(func.count(Student.id)).where(Student.department_id == dept.id)
        )
        from app.models.course import Course

        course_count = await db.execute(
            select(func.count(Course.id)).where(Course.department_id == dept.id)
        )

        department_data.append({
            "id": dept.id,
            "name": dept.name,
            "code": dept.code,
            "description": dept.description,
            "head": (
                {
                    "id": dept.head.id,
                    "name": f"{dept.head.first_name} {dept.head.last_name}",
                }
                if dept.head
                else None
            ),
            "student_count": student_count.scalar() or 0,
            "course_count": course_count.scalar() or 0,
        })

    return department_data


async def get_faculty_department_heads(
    db: AsyncSession, faculty_id: int
) -> list[dict]:
    """Get all department heads in a faculty."""
    # Get all departments in the faculty
    departments = await db.execute(
        select(Department.id).where(Department.faculty_id == faculty_id)
    )
    department_ids = [d[0] for d in departments.all()]

    # Get department heads for these departments
    result = await db.execute(
        select(DepartmentHead)
        .options(selectinload(DepartmentHead.department))
        .where(DepartmentHead.department_id.in_(department_ids))
    )
    dept_heads = list(result.unique().scalars().all())

    return [
        {
            "id": dh.id,
            "employee_id": dh.employee_id,
            "name": f"{dh.first_name} {dh.last_name}",
            "title": dh.title,
            "department": dh.department.name if dh.department else None,
            "department_id": dh.department_id,
            "term_start": str(dh.term_start),
            "term_end": str(dh.term_end) if dh.term_end else None,
        }
        for dh in dept_heads
    ]


async def assign_department_head(
    db: AsyncSession, department_id: int, dept_head_id: int
) -> dict:
    """Assign a department head to a department."""
    # Verify department head exists
    result = await db.execute(
        select(DepartmentHead).where(DepartmentHead.id == dept_head_id)
    )
    dept_head = result.scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head not found")

    # Update department
    dept_result = await db.execute(
        select(Department).where(Department.id == department_id)
    )
    department = dept_result.scalar_one_or_none()
    if not department:
        raise NotFoundError("Department not found")

    department.head_of_department_id = dept_head_id
    await db.commit()

    return {
        "department_id": department.id,
        "department_name": department.name,
        "department_head_id": dept_head.id,
        "department_head_name": f"{dept_head.first_name} {dept_head.last_name}",
    }


async def create_faculty_announcement(
    db: AsyncSession, faculty_id: int, title: str, content: str, priority: str = "normal"
) -> dict:
    """Create a faculty-level announcement."""
    from app.models.announcement import Announcement

    announcement = Announcement(
        title=title,
        content=content,
        faculty_id=faculty_id,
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


async def create_department(
    db: AsyncSession,
    faculty_id: int,
    name: str,
    code: str,
    description: str | None = None,
) -> dict:
    """Create a new department under a faculty."""
    department = Department(
        name=name,
        code=code,
        description=description,
        faculty_id=faculty_id,
    )
    db.add(department)
    await db.commit()
    await db.refresh(department)

    return {
        "id": department.id,
        "name": department.name,
        "code": department.code,
        "description": department.description,
        "faculty_id": department.faculty_id,
    }
