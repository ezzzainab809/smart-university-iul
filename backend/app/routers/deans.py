"""Dean routes."""

from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import chat_rate_limit
from app.core.sse import sse_response
from app.database import get_db
from app.dependencies import get_current_dean, get_current_user
from app.models.dean import Dean
from app.models.user import User
from app.schemas.announcement import ScopedAnnouncementCreate
from app.schemas.role_chat import RoleChatRequest, RoleChatResponse
from app.services import role_agent_service
from app.services.dean_service import (
    assign_department_head,
    create_faculty_announcement,
    get_faculty_department_heads,
    get_faculty_departments,
    get_faculty_statistics,
    get_dean_by_user_id,
)

router = APIRouter(prefix="/api/deans", tags=["Deans"])


@router.post("/me/chat", response_model=RoleChatResponse, dependencies=[Depends(chat_rate_limit)])
async def dean_chat(
    data: RoleChatRequest,
    _: Dean = Depends(get_current_dean),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Role-scoped AI assistant for the authenticated dean."""
    result = await role_agent_service.process_role_message(
        db, "dean", user, data.message, [m.model_dump() for m in data.history]
    )
    return RoleChatResponse(**result)


@router.post("/me/chat/stream", dependencies=[Depends(chat_rate_limit)])
async def dean_chat_stream(
    data: RoleChatRequest,
    _: Dean = Depends(get_current_dean),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Streaming (SSE) variant of the dean assistant."""
    history = [m.model_dump() for m in data.history]
    return sse_response(
        role_agent_service.process_role_message_stream(db, "dean", user, data.message, history)
    )


@router.get("/me/profile")
async def get_dean_profile_endpoint(
    dean: Dean = Depends(get_current_dean),
):
    """Get the authenticated dean's profile."""
    return {
        "id": dean.id,
        "employee_id": dean.employee_id,
        "first_name": dean.first_name,
        "last_name": dean.last_name,
        "title": dean.title,
        "appointment_date": str(dean.appointment_date),
        "term_start": str(dean.term_start),
        "term_end": str(dean.term_end) if dean.term_end else None,
        "faculty": {
            "id": dean.faculty.id,
            "name": dean.faculty.name,
            "code": dean.faculty.code,
        } if dean.faculty else None,
        "email": dean.user.email if dean.user else None,
    }


@router.get("/faculty/statistics")
async def get_faculty_statistics_endpoint(
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Get statistics for the dean's faculty."""
    return await get_faculty_statistics(db, dean.faculty_id)


@router.get("/faculty/departments")
async def get_faculty_departments_endpoint(
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Get all departments in the faculty."""
    departments = await get_faculty_departments(db, dean.faculty_id)
    return {"departments": departments}


@router.get("/faculty/department-heads")
async def get_faculty_department_heads_endpoint(
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Get all department heads in the faculty."""
    dept_heads = await get_faculty_department_heads(db, dean.faculty_id)
    return {"department_heads": dept_heads}


@router.put("/faculty/departments/{department_id}/head")
async def assign_department_head_endpoint(
    department_id: int,
    dept_head_id: int,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Reassign an existing department head to this department."""
    return await assign_department_head(
        db, department_id, dept_head_id, faculty_id=dean.faculty_id,
    )


@router.delete("/faculty/departments/{department_id}/head")
async def vacate_department_head_endpoint(
    department_id: int,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Clear the department's head (vacate)."""
    from app.services.dean_service import vacate_department_head
    return await vacate_department_head(db, dean.faculty_id, department_id)


@router.post("/faculty/departments/{department_id}/head/promote")
async def promote_professor_to_head_endpoint(
    department_id: int,
    professor_id: int,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Promote an existing professor of this department to be its HoD."""
    from app.services.dean_service import promote_professor_to_head
    return await promote_professor_to_head(
        db, dean.faculty_id, department_id, professor_id,
    )



@router.post("/faculty/announcements")
async def create_faculty_announcement_endpoint(
    data: ScopedAnnouncementCreate,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Create a faculty-level announcement."""
    return await create_faculty_announcement(
        db, dean.faculty_id, data.title, data.content, data.priority
    )


@router.post("/faculty/departments")
async def create_department_endpoint(
    data: CreateDepartmentRequest,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Create a new department in this faculty WITH a founding HoD."""
    from app.services.dean_service import create_department_for_dean
    return await create_department_for_dean(
        db, dean.faculty_id,
        name=data.name, code=data.code, description=data.description,
        head_dept_head_id=data.head_dept_head_id,
        head_professor_id=data.head_professor_id,
    )


@router.delete("/faculty/departments/{department_id}")
async def delete_department_endpoint(
    department_id: int,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Delete a department from this faculty. Fails if it still has
    students, professors, or courses. Deletes its HoD row too."""
    from app.services.dean_service import delete_department_for_dean
    return await delete_department_for_dean(db, dean.faculty_id, department_id)


@router.get("/faculty/professors")
async def get_faculty_professors_endpoint(
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """All professors in this faculty (any dept). Used to seed pickers."""
    from app.services.dean_service import get_faculty_professors
    professors = await get_faculty_professors(db, dean.faculty_id)
    return {"professors": professors}
@router.get("/departments/{department_id}")
async def get_department_detail_endpoint(
    department_id: int,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Per-dept detail: HoD + stats + professors + at-risk roster."""
    from app.services.dean_service import get_department_detail_for_dean
    return await get_department_detail_for_dean(db, dean.faculty_id, department_id)
@router.get("/faculty/schedule")
async def get_faculty_schedule_endpoint(
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Weekly schedule for every section in this faculty's current semester."""
    from app.services.dean_service import get_faculty_schedule
    return await get_faculty_schedule(db, dean.faculty_id)


@router.get("/faculty/exams")
async def get_faculty_exams_endpoint(
    when: str = "all",
    course_code: str | None = None,
    department_code: str | None = None,
    exam_type: str | None = None,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """All exams scheduled across the faculty."""
    from app.services.dean_service import get_faculty_exams
    exams = await get_faculty_exams(
        db, dean.faculty_id, when=when,
        course_code=course_code, department_code=department_code,
        exam_type=exam_type,
    )
    return {"exams": exams}
