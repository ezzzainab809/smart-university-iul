"""Conversation persistence + context assembly (Enhancement #7).

This module owns *conversation state* for the chat agent. State lives entirely
in our own database (``conversation_logs``) — nothing is offloaded to the model
provider — so the Permission Firewall boundary (Enhancement #3) still holds for
everything a tool ever retrieved.

Three responsibilities:

* **Faithful turn storage** — every message of a turn is persisted, including
  the assistant's tool-call requests and the tool results that answer them
  (``tool_calls`` / ``tool_call_id`` / ``name``). That lets a later turn be
  grounded on data already fetched, without re-calling the tool.
* **Bounded context assembly** — ``build_context`` returns a model-ready message
  list: a rolling *summary* of older turns (if any) followed by the most recent
  window of messages replayed verbatim. The size is bounded regardless of how
  long the conversation is, which is what keeps latency flat (see the timing
  test in ``tests/test_conversation_latency.py``).
* **Compaction** — once a session accumulates more un-summarized messages than
  ``AGENT_COMPACT_THRESHOLD_MESSAGES``, the overflow is folded into the rolling
  summary. Compaction runs *after* the user already has their answer, so it
  never sits in the response hot path.
"""

import json
import logging

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.conversation import ConversationLog

logger = logging.getLogger(__name__)


# --------------------------------------------------------------------------- #
# Low-level persistence
# --------------------------------------------------------------------------- #
async def save_message(
    db: AsyncSession,
    user_id: int,
    session_id: str,
    role: str,
    content: str,
    *,
    tool_calls: str | None = None,
    tool_call_id: str | None = None,
    name: str | None = None,
    summary_watermark_id: int | None = None,
) -> ConversationLog:
    msg = ConversationLog(
        user_id=user_id,
        session_id=session_id,
        role=role,
        content=content or "",
        tool_calls=tool_calls,
        tool_call_id=tool_call_id,
        name=name,
        summary_watermark_id=summary_watermark_id,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return msg


async def persist_turn(
    db: AsyncSession,
    user_id: int,
    session_id: str,
    user_message: str,
    turn_messages: list[dict],
) -> None:
    """Persist one full exchange: the user message followed by every message the
    agent produced this turn (assistant tool-call requests, tool results, and
    the final assistant answer), preserving the structure needed to replay them
    as a valid Chat Completions sequence later."""
    await save_message(db, user_id, session_id, "user", user_message)
    for m in turn_messages:
        role = m.get("role")
        if role == "assistant" and m.get("tool_calls"):
            await save_message(
                db, user_id, session_id, "assistant", m.get("content") or "",
                tool_calls=json.dumps(m["tool_calls"]),
            )
        elif role == "tool":
            await save_message(
                db, user_id, session_id, "tool", m.get("content") or "",
                tool_call_id=m.get("tool_call_id"), name=m.get("name"),
            )
        elif role == "assistant":
            await save_message(db, user_id, session_id, "assistant", m.get("content") or "")


# --------------------------------------------------------------------------- #
# Context assembly (what the model sees)
# --------------------------------------------------------------------------- #
async def _latest_summary(
    db: AsyncSession, user_id: int, session_id: str
) -> ConversationLog | None:
    return (
        await db.execute(
            select(ConversationLog)
            .where(ConversationLog.user_id == user_id)
            .where(ConversationLog.session_id == session_id)
            .where(ConversationLog.role == "summary")
            .order_by(ConversationLog.id.desc())
            .limit(1)
        )
    ).scalars().first()


async def _live_messages(
    db: AsyncSession, user_id: int, session_id: str, after_id: int
) -> list[ConversationLog]:
    """Non-summary messages created after ``after_id``, oldest first."""
    return list(
        (
            await db.execute(
                select(ConversationLog)
                .where(ConversationLog.user_id == user_id)
                .where(ConversationLog.session_id == session_id)
                .where(ConversationLog.role != "summary")
                .where(ConversationLog.id > after_id)
                .order_by(ConversationLog.id.asc())
            )
        ).scalars().all()
    )


def _trim_to_user_boundary(rows: list[ConversationLog]) -> list[ConversationLog]:
    """Drop leading rows until the window starts on a ``user`` message. This
    prevents an orphaned tool / assistant-with-tool_calls turn at the front,
    which the API rejects (every assistant tool_call must be followed by its
    tool result; a window must not begin mid-exchange). If no user message is in
    the window, return nothing — the rolling summary still carries the context,
    and an invalid leading turn would error the whole request."""
    start = 0
    while start < len(rows) and rows[start].role != "user":
        start += 1
    return rows[start:]


def _row_to_message(row: ConversationLog) -> dict:
    if row.role == "assistant" and row.tool_calls:
        return {
            "role": "assistant",
            "content": row.content or None,
            "tool_calls": json.loads(row.tool_calls),
        }
    if row.role == "tool":
        return {
            "role": "tool",
            "tool_call_id": row.tool_call_id,
            "name": row.name,
            "content": row.content,
        }
    return {"role": row.role, "content": row.content}


async def build_context(
    db: AsyncSession, user_id: int, session_id: str
) -> list[dict]:
    """Assemble the bounded history the agent prepends to the new user message:
    the rolling summary (as a system note) plus the most recent window of
    messages, replayed with full tool structure."""
    if not user_id:  # public/unauthenticated sessions are not persisted
        return []

    summary = await _latest_summary(db, user_id, session_id)
    watermark = summary.summary_watermark_id if summary else 0
    live = await _live_messages(db, user_id, session_id, watermark or 0)

    window = settings.AGENT_HISTORY_WINDOW_MESSAGES
    recent = _trim_to_user_boundary(live[-window:])

    messages: list[dict] = []
    if summary and summary.content:
        messages.append({
            "role": "system",
            "content": "Summary of earlier conversation (for context):\n" + summary.content,
        })
    messages.extend(_row_to_message(r) for r in recent)
    return messages


# --------------------------------------------------------------------------- #
# Compaction (runs after the answer is delivered)
# --------------------------------------------------------------------------- #
def _render_for_summary(rows: list[ConversationLog]) -> str:
    """Flatten messages into a compact transcript for the summarizer. Tool
    results are condensed to a short marker — the salient facts are what the
    summary must keep, not the raw JSON."""
    lines = []
    for r in rows:
        if r.role == "user":
            lines.append(f"Student: {r.content}")
        elif r.role == "assistant" and r.tool_calls:
            try:
                names = ", ".join(tc["function"]["name"] for tc in json.loads(r.tool_calls))
            except (json.JSONDecodeError, KeyError, TypeError):
                names = "tools"
            lines.append(f"Assistant (called: {names})")
        elif r.role == "assistant":
            lines.append(f"Assistant: {r.content}")
        elif r.role == "tool":
            snippet = (r.content or "")[:500]
            lines.append(f"Tool[{r.name}] result: {snippet}")
    return "\n".join(lines)


async def maybe_compact(db: AsyncSession, user_id: int, session_id: str) -> bool:
    """If the session has more un-summarized messages than the threshold, fold
    the overflow (everything older than the recent window) into a new rolling
    summary. Returns True when a summary was written. Best-effort: any failure
    is logged and swallowed so it can never break the chat path."""
    if not user_id:
        return False
    try:
        summary = await _latest_summary(db, user_id, session_id)
        watermark = summary.summary_watermark_id if summary else 0
        live = await _live_messages(db, user_id, session_id, watermark or 0)
        if len(live) <= settings.AGENT_COMPACT_THRESHOLD_MESSAGES:
            return False

        window = settings.AGENT_HISTORY_WINDOW_MESSAGES
        recent = _trim_to_user_boundary(live[-window:])
        # Overflow = everything before the retained recent window.
        retained_ids = {r.id for r in recent}
        overflow = [r for r in live if r.id not in retained_ids]
        if not overflow:
            return False

        new_watermark = overflow[-1].id
        prior = summary.content if summary else ""
        transcript = _render_for_summary(overflow)

        # Lazy import avoids any import cycle with the agent module.
        from app.services import agent_service

        new_summary = await agent_service.summarize_history(prior, transcript)
        if not new_summary:
            return False

        await save_message(
            db, user_id, session_id, "summary", new_summary,
            summary_watermark_id=new_watermark,
        )
        logger.info(
            "Compacted session %s: folded %d messages, watermark=%d",
            session_id, len(overflow), new_watermark,
        )
        return True
    except Exception as e:  # never let compaction break chat
        logger.warning("Compaction skipped for session %s: %s", session_id, e)
        return False


# --------------------------------------------------------------------------- #
# History for the UI (human-readable transcript only)
# --------------------------------------------------------------------------- #
async def get_history(
    db: AsyncSession, user_id: int, session_id: str, limit: int = 20
) -> list[ConversationLog]:
    """Displayable transcript: user + assistant *text* turns only. Tool-call,
    tool-result, and summary rows are internal and excluded from the UI view."""
    result = await db.execute(
        select(ConversationLog)
        .where(ConversationLog.user_id == user_id)
        .where(ConversationLog.session_id == session_id)
        .where(ConversationLog.role.in_(("user", "assistant")))
        .where(ConversationLog.tool_calls.is_(None))
        .where(func.length(ConversationLog.content) > 0)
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
        .where(ConversationLog.role.in_(("user", "assistant")))
        .where(ConversationLog.tool_calls.is_(None))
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
