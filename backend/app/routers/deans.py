"""Dean routes."""

from typing import Optional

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
    create_department,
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
):
    """Get statistics for the dean's faculty."""
    async for db in get_db():
        stats = await get_faculty_statistics(db, dean.faculty_id)
        return stats


@router.get("/faculty/departments")
async def get_faculty_departments_endpoint(
    dean: Dean = Depends(get_current_dean),
):
    """Get all departments in the faculty."""
    async for db in get_db():
        departments = await get_faculty_departments(db, dean.faculty_id)
        return {"departments": departments}


@router.get("/faculty/department-heads")
async def get_faculty_department_heads_endpoint(
    dean: Dean = Depends(get_current_dean),
):
    """Get all department heads in the faculty."""
    async for db in get_db():
        dept_heads = await get_faculty_department_heads(db, dean.faculty_id)
        return {"department_heads": dept_heads}


@router.put("/faculty/departments/{department_id}/head")
async def assign_department_head_endpoint(
    department_id: int,
    dept_head_id: int,
    dean: Dean = Depends(get_current_dean),
):
    """Assign a department head to a department."""
    async for db in get_db():
        result = await assign_department_head(db, department_id, dept_head_id)
        return result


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
    name: str,
    code: str,
    description: Optional[str] = None,
    dean: Dean = Depends(get_current_dean),
):
    """Create a new department under the faculty."""
    async for db in get_db():
        department = await create_department(
            db, dean.faculty_id, name, code, description
        )
        return department
