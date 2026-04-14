from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import ConversationLog


async def save_message(
    db: AsyncSession, user_id: int, session_id: str, role: str, content: str
) -> ConversationLog:
    msg = ConversationLog(
        user_id=user_id,
        session_id=session_id,
        role=role,
        content=content,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return msg


async def get_history(
    db: AsyncSession, user_id: int, session_id: str, limit: int = 20
) -> list[ConversationLog]:
    result = await db.execute(
        select(ConversationLog)
        .where(ConversationLog.user_id == user_id)
        .where(ConversationLog.session_id == session_id)
        .order_by(ConversationLog.created_at.desc())
        .limit(limit)
    )
    messages = list(result.scalars().all())
    messages.reverse()
    return messages


async def get_user_sessions(db: AsyncSession, user_id: int) -> list[dict]:
    result = await db.execute(
        select(
            ConversationLog.session_id,
            func.count(ConversationLog.id).label("message_count"),
            func.max(ConversationLog.created_at).label("last_message_at"),
        )
        .where(ConversationLog.user_id == user_id)
        .group_by(ConversationLog.session_id)
        .order_by(func.max(ConversationLog.created_at).desc())
    )
    return [
        {
            "session_id": row[0],
            "message_count": row[1],
            "last_message_at": row[2],
        }
        for row in result.fetchall()
    ]


async def delete_session(db: AsyncSession, user_id: int, session_id: str) -> None:
    await db.execute(
        delete(ConversationLog)
        .where(ConversationLog.user_id == user_id)
        .where(ConversationLog.session_id == session_id)
    )
    await db.commit()
