from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_professor
from app.models.professor import Professor
from app.services.professor_agent_service import process_professor_message

router = APIRouter(prefix="/api/professors/me/chat", tags=["Professor Chat"])


class ProfChatMessage(BaseModel):
    role: str
    content: str


class ProfChatRequest(BaseModel):
    message: str
    history: list[ProfChatMessage] = []


class ProfChatResponse(BaseModel):
    response: str
    tools_called: int = 0
    processing_time_ms: float = 0


@router.post("", response_model=ProfChatResponse)
async def professor_chat(
    data: ProfChatRequest,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    result = await process_professor_message(
        db, professor.id, data.message, [m.model_dump() for m in data.history]
    )
    return ProfChatResponse(**result)
