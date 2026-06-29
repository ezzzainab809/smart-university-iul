import json

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import chat_rate_limit
from app.database import get_db
from app.dependencies import get_current_user
from app.models.student import Student
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse, ConversationRead, SessionRead
from app.services import chat_service, conversation_service

router = APIRouter(prefix="/api/chat", tags=["Chat"], dependencies=[Depends(chat_rate_limit)])

# Headers that keep Server-Sent Events flowing through proxies without buffering.
_SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def _sse(event_stream) -> StreamingResponse:
    """Wrap an async iterator of event dicts as an SSE byte stream."""
    async def gen():
        async for event in event_stream:
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream", headers=_SSE_HEADERS)


@router.post("/", response_model=ChatResponse)
async def send_message(
    data: ChatRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check if user is a student to provide personalized context
    student_id = None
    if user.student_profile is not None:
        student_id = user.student_profile.id

    return await chat_service.chat(
        db, user.id, data.session_id, data.message, student_id
    )


@router.post("/stream")
async def send_message_stream(
    data: ChatRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Streaming (SSE) variant of POST /api/chat/."""
    student_id = None
    if user.student_profile is not None:
        student_id = user.student_profile.id

    return _sse(chat_service.chat_stream(
        db, user.id, data.session_id, data.message, student_id
    ))


@router.post("/public", response_model=ChatResponse)
async def send_public_message(
    data: ChatRequest,
    db: AsyncSession = Depends(get_db),
):
    """Public chat endpoint - no authentication required. Only public university functions available."""
    return await chat_service.chat(
        db, user_id=0, session_id=data.session_id, message=data.message, student_id=None
    )


@router.post("/public/stream")
async def send_public_message_stream(
    data: ChatRequest,
    db: AsyncSession = Depends(get_db),
):
    """Streaming (SSE) variant of POST /api/chat/public."""
    return _sse(chat_service.chat_stream(
        db, user_id=0, session_id=data.session_id, message=data.message, student_id=None
    ))


@router.get("/sessions", response_model=list[SessionRead])
async def list_sessions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.get_user_sessions(db, user.id)


@router.get("/sessions/{session_id}", response_model=list[ConversationRead])
async def get_session_messages(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await conversation_service.get_history(db, user.id, session_id, limit=100)


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await conversation_service.delete_session(db, user.id, session_id)
    return {"message": "Session deleted"}
