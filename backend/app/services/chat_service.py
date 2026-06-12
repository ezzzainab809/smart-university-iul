import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.services import agent_service, conversation_service

logger = logging.getLogger(__name__)


async def chat(
    db: AsyncSession,
    user_id: int,
    session_id: str | None,
    message: str,
    student_id: int | None = None,
) -> dict:
    if not session_id:
        session_id = str(uuid.uuid4())[:8]

    # Get conversation history (capped by agent internally, but fetch enough)
    history_records = await conversation_service.get_history(db, user_id, session_id, limit=12)
    conversation_history = [
        {"role": msg.role, "content": msg.content} for msg in history_records
    ]

    # Process through the agent
    result = await agent_service.process_message(
        db=db,
        user_id=user_id,
        student_id=student_id,
        message=message,
        conversation_history=conversation_history,
    )

    # Save conversation (skip for public/unauthenticated users)
    if user_id:
        await conversation_service.save_message(db, user_id, session_id, "user", message)
        await conversation_service.save_message(db, user_id, session_id, "assistant", result["response"])

    return {
        "response": result["response"],
        "session_id": session_id,
        "sources": result["sources"],
        "function_calls_executed": result["function_calls_executed"],
        "processing_time_ms": result["processing_time_ms"],
    }


async def chat_stream(
    db: AsyncSession,
    user_id: int,
    session_id: str | None,
    message: str,
    student_id: int | None = None,
):
    """Streaming variant of chat().

    Yields event dicts ready for SSE serialization:
      {"type": "meta",  "session_id": <str>}      sent first
      {"type": "token", "data": <str>}            incremental answer text
      {"type": "done",  "data": {...}}            sources + metadata

    The conversation is persisted only after the full answer is streamed.
    """
    if not session_id:
        session_id = str(uuid.uuid4())[:8]

    history_records = await conversation_service.get_history(db, user_id, session_id, limit=12)
    conversation_history = [
        {"role": msg.role, "content": msg.content} for msg in history_records
    ]

    yield {"type": "meta", "session_id": session_id}

    full_response = ""
    async for event in agent_service.process_message_stream(
        db=db,
        user_id=user_id,
        student_id=student_id,
        message=message,
        conversation_history=conversation_history,
    ):
        if event["type"] == "token":
            full_response += event["data"]
        yield event

    # Persist once the answer is complete (skip for public/unauthenticated users)
    if user_id:
        await conversation_service.save_message(db, user_id, session_id, "user", message)
        await conversation_service.save_message(db, user_id, session_id, "assistant", full_response)
