"""Department Head routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_department_head
from app.models.department_head import DepartmentHead
from app.schemas.announcement import ScopedAnnouncementCreate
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
):
    """Get statistics for the department head's department."""
    async for db in get_db():
        stats = await get_department_statistics(db, dept_head.department_id)
        return stats


@router.get("/department/professors")
async def get_department_professors_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
):
    """Get all professors in the department."""
    async for db in get_db():
        professors = await get_department_professors(db, dept_head.department_id)
        return {"professors": professors}


@router.get("/department/courses")
async def get_department_courses_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
):
    """Get all courses offered by the department."""
    async for db in get_db():
        courses = await get_department_courses(db, dept_head.department_id)
        return {"courses": courses}


@router.get("/department/students")
async def get_department_students_endpoint(
    dept_head: DepartmentHead = Depends(get_current_department_head),
):
    """Get all students in the department."""
    async for db in get_db():
        students = await get_department_students(db, dept_head.department_id)
        return {"students": students}


@router.post("/department/announcements")
async def create_department_announcement_endpoint(
    data: ScopedAnnouncementCreate,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Create a department-level announcement."""
    return await create_department_announcement(
        db, dept_head.department_id, data.title, data.content, data.priority
    )
