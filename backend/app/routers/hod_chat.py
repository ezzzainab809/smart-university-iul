"""HoD chat endpoint."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_department_head
from app.models.department_head import DepartmentHead
from app.services.hod_agent_service import process_hod_message

router = APIRouter(prefix="/api/department-heads/me/chat", tags=["HoD Chat"])


class HodChatMessage(BaseModel):
    role: str
    content: str


class HodChatRequest(BaseModel):
    message: str
    history: list[HodChatMessage] = []


class HodChatResponse(BaseModel):
    response: str
    tools_called: int = 0
    processing_time_ms: float = 0


@router.post("", response_model=HodChatResponse)
async def hod_chat(
    data: HodChatRequest,
    dept_head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    result = await process_hod_message(
        db, dept_head.id, data.message, [m.model_dump() for m in data.history]
    )
    return HodChatResponse(**result)
