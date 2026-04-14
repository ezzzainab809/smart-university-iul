from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.student import Student
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse, ConversationRead, SessionRead
from app.services import chat_service, conversation_service

router = APIRouter(prefix="/api/chat", tags=["Chat"])


@router.post("/", response_model=ChatResponse)
async def send_message(
    data: ChatRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check if user is a student to provide personalized context
    student_id = None
    if user.role == "student":
        result = await db.execute(
            select(Student).where(Student.user_id == user.id)
        )
        student = result.scalar_one_or_none()
        if student:
            student_id = student.id

    return await chat_service.chat(
        db, user.id, data.session_id, data.message, student_id
    )


@router.post("/public", response_model=ChatResponse)
async def send_public_message(
    data: ChatRequest,
    db: AsyncSession = Depends(get_db),
):
    """Public chat endpoint - no authentication required. Only public university functions available."""
    return await chat_service.chat(
        db, user_id=0, session_id=data.session_id, message=data.message, student_id=None
    )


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
