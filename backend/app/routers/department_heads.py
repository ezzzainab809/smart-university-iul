"""Department Head routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_department_head
from app.models.department_head import DepartmentHead
from app.services.department_head_service import (
    create_department_announcement,
    get_department_courses,
    get_department_professors,
    get_department_statistics,
    get_department_students,
    get_department_head_by_user_id,
)

router = APIRouter(prefix="/api/department-heads", tags=["Department Heads"])


@router.get("/me/profile")
async def get_dept_head_profile_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
):
    """Get the authenticated department head's profile."""
    return {
        "id": dept_head.id,
        "user_id": dept_head.user.id if dept_head.user else None,
        "employee_id": dept_head.employee_id,
        "first_name": dept_head.first_name,
        "last_name": dept_head.last_name,
        "title": dept_head.title,
        "appointment_date": str(dept_head.appointment_date),
        "term_start": str(dept_head.term_start),
        "term_end": str(dept_head.term_end) if dept_head.term_end else None,
        "department": {
            "id": dept_head.department.id,
            "name": dept_head.department.name,
            "code": dept_head.department.code,
        } if dept_head.department else None,
        "email": dept_head.user.email if dept_head.user else None,
    }


@router.get("/department/statistics")
async def get_department_statistics_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Get statistics for the department head's department."""
    return await get_department_statistics(db, dept_head.department_id)


@router.get("/department/professors")
async def get_department_professors_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Get all professors in the department."""
    professors = await get_department_professors(db, dept_head.department_id)
    return {"professors": professors}


@router.get("/department/courses")
async def get_department_courses_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Get all courses offered by the department."""
    courses = await get_department_courses(db, dept_head.department_id)
    return {"courses": courses}


@router.get("/department/students")
async def get_department_students_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Get all students in the department."""
    students = await get_department_students(db, dept_head.department_id)
    return {"students": students}


@router.post("/department/announcements")
async def create_department_announcement_endpoint(
    title: str,
    content: str,
    priority: str = "normal",
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Create a department-level announcement."""
    return await create_department_announcement(
        db, dept_head.department_id, title, content, priority
    )
@router.get("/department/analytics")
async def get_department_analytics_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Charts data — GPA distribution + enrolment per course."""
    from app.services.department_head_service import get_department_analytics
    return await get_department_analytics(db, dept_head.department_id)


@router.get("/professors/{professor_id}/schedule")
async def get_professor_detail_endpoint(
    professor_id: int,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Detailed profile + schedule + sections + stats for one professor.
    Returns 404 if the prof is not in this HoD's department."""
    from app.services.department_head_service import get_professor_detail
    return await get_professor_detail(db, dept_head.department_id, professor_id)


@router.get("/students/{student_id}")
async def get_student_detail_endpoint(
    student_id: int,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Profile + transcript + at-risk reasons for one student.
    Returns 404 if the student is not in this HoD's department."""
    from app.services.department_head_service import get_student_detail_for_hod
    return await get_student_detail_for_hod(db, dept_head.department_id, student_id)
@router.get("/courses/{course_id}")
async def get_course_detail_endpoint(
    course_id: int,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Course profile + sections + roster + stats. 404 if outside this dept."""
    from app.services.department_head_service import get_course_detail_for_hod
    return await get_course_detail_for_hod(db, dept_head.department_id, course_id)
@router.get("/department/schedule")
async def get_department_schedule_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Weekly schedule for every section in this department's current semester."""
    from app.services.department_head_service import get_department_schedule
    return await get_department_schedule(db, dept_head.department_id)
@router.get("/department/exams")
async def get_department_exams_endpoint(
    when: str = "all",
    course_code: str | None = None,
    exam_type: str | None = None,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """All exams scheduled for courses in this department.
    Query params: when=upcoming|past|all · course_code · exam_type."""
    from app.services.department_head_service import get_department_exams
    exams = await get_department_exams(
        db, dept_head.department_id, when=when,
        course_code=course_code, exam_type=exam_type,
    )
    return {"exams": exams}
