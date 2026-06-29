from datetime import datetime

from sqlalchemy import ForeignKey, Index, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ConversationLog(Base):
    __tablename__ = "conversation_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    session_id: Mapped[str] = mapped_column(String(50), index=True)
    role: Mapped[str] = mapped_column(String(20))  # user | assistant | tool | summary
    content: Mapped[str] = mapped_column(Text)
    # Tool-call bookkeeping (#3 — tool results in history). Populated only for
    # assistant turns that requested tools (``tool_calls`` JSON) and for the
    # ``tool`` result turns that answer them (``tool_call_id`` + ``name``). NULL
    # for ordinary user/assistant/summary text.
    tool_calls: Mapped[str | None] = mapped_column(Text, nullable=True)
    tool_call_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # For ``summary`` rows only: the id of the last message this summary folds in.
    # Context assembly replays the summary plus every message created after it.
    summary_watermark_id: Mapped[int | None] = mapped_column(nullable=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        Index("ix_conversation_user_session", "user_id", "session_id", "created_at"),
    )
