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

    # Bounded, model-ready context: rolling summary + recent window (#7).
    conversation_history = await conversation_service.build_context(db, user_id, session_id)

    # Process through the agent
    result = await agent_service.process_message(
        db=db,
        user_id=user_id,
        student_id=student_id,
        message=message,
        conversation_history=conversation_history,
    )

    # Persist the full turn, then compact older history off the hot path — the
    # user already has their answer by the time compaction runs.
    if user_id:
        await conversation_service.persist_turn(
            db, user_id, session_id, message, result["turn_messages"]
        )
        await conversation_service.maybe_compact(db, user_id, session_id)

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

    # Bounded, model-ready context: rolling summary + recent window (#7).
    conversation_history = await conversation_service.build_context(db, user_id, session_id)

    yield {"type": "meta", "session_id": session_id}

    turn_messages: list[dict] = []
    async for event in agent_service.process_message_stream(
        db=db,
        user_id=user_id,
        student_id=student_id,
        message=message,
        conversation_history=conversation_history,
    ):
        # Internal: capture this turn's messages for persistence; don't forward.
        if event["type"] == "_persist":
            turn_messages = event["data"]
            continue
        yield event

    # Persist the full turn + compact off the hot path (skip public users).
    if user_id:
        await conversation_service.persist_turn(
            db, user_id, session_id, message, turn_messages
        )
        await conversation_service.maybe_compact(db, user_id, session_id)
