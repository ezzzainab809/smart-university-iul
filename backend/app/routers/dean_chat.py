from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_dean
from app.models.dean import Dean
from app.services.dean_agent_service import process_dean_message


router = APIRouter(prefix="/api/deans", tags=["Dean Chat"])


class ChatTurn(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatTurn] = []


@router.post("/me/chat")
async def dean_chat(
    data: ChatRequest,
    dean: Dean = Depends(get_current_dean),
    db: AsyncSession = Depends(get_db),
):
    """Dean AI assistant — faculty-scoped tools + RAG."""
    return await process_dean_message(
        db, dean.id, data.message, [m.model_dump() for m in data.history]
    )
