"""Latency benchmark for context-aware conversation (Enhancement #7).

The concern this guards against: as a chat session grows, the prompt sent to the
model grows too, and model latency is dominated by how many input tokens it must
prefill. Without bounded context, a long advising conversation gets steadily
slower. This test proves the compaction + windowing in ``conversation_service``
keeps the per-turn prompt — and therefore latency — *flat* regardless of how
long the conversation runs.

It is fully hermetic: an in-memory SQLite DB runs the **real** conversation
service (``build_context`` / ``persist_turn`` / ``maybe_compact``); only the
LLM summarizer is stubbed (instant, deterministic) so no network is touched.
Model latency is *modelled* from prompt/output token counts — we are measuring
the effect of context size on latency, which is reproducible, not the network.

Run it with output:  pytest tests/test_conversation_latency.py -s
"""

from collections.abc import AsyncGenerator

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.models.conversation import ConversationLog
from app.services import conversation_service as cs

USER_ID = 1
SESSION = "bench"


# --------------------------------------------------------------------------- #
# Hermetic in-memory DB with only the conversation_logs table.
# --------------------------------------------------------------------------- #
@pytest_asyncio.fixture
async def convo_db() -> AsyncGenerator[AsyncSession, None]:
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(
            ConversationLog.metadata.create_all, tables=[ConversationLog.__table__]
        )
    session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with session() as s:
        yield s
    await engine.dispose()


# --------------------------------------------------------------------------- #
# Token + latency model.
# --------------------------------------------------------------------------- #
try:
    import tiktoken

    _ENC = tiktoken.get_encoding("o200k_base")  # gpt-4o family

    def _tok(text: str) -> int:
        return len(_ENC.encode(text or ""))
except Exception:  # pragma: no cover - tiktoken always present here
    def _tok(text: str) -> int:
        return max(1, len(text or "") // 4)


def _count_prompt_tokens(context: list[dict], user_message: str) -> int:
    """Approximate the input tokens the model would prefill for a turn: the
    assembled history context + the new user message + a small system overhead."""
    total = 8  # per-message framing overhead, roughly
    for m in context:
        total += _tok(m.get("content") or "")
        for tc in m.get("tool_calls", []) or []:
            total += _tok(tc["function"]["name"]) + _tok(tc["function"].get("arguments", ""))
        total += 4
    total += _tok(user_message) + 4
    return total


# A deliberately simple, documented latency model (NOT measured network truth):
# time-to-first-token grows with the prompt the model must prefill; generation
# scales with output length. Constants are representative of a small hosted
# model and are what we hold the architecture against.
_BASE_MS = 180.0          # fixed request/queue overhead
_PREFILL_MS_PER_TOK = 0.45  # input-token prefill cost
_GEN_MS_PER_TOK = 6.0       # output-token generation cost


def _model_latency_ms(prompt_tokens: int, output_tokens: int) -> float:
    return _BASE_MS + _PREFILL_MS_PER_TOK * prompt_tokens + _GEN_MS_PER_TOK * output_tokens


# --------------------------------------------------------------------------- #
# Turn simulation — what a real agent turn produces, without the LLM.
# --------------------------------------------------------------------------- #
def _simulate_turn(turn_idx: int) -> tuple[str, list[dict], int]:
    """Return (user_message, turn_messages, output_tokens) for turn ``turn_idx``.
    Every third turn exercises a tool call + tool result (#3) so the benchmark
    covers the heavier, structured path too."""
    user_message = (
        f"Turn {turn_idx}: can I take the next networking course, and what's my "
        f"standing in the courses we discussed earlier?"
    )
    answer = (
        f"[turn {turn_idx}] Based on your record you are eligible; your GPA trend "
        f"is stable and you have 3 prerequisites cleared. Here is the detailed "
        f"reasoning and the recommended sequence for the coming semester."
    )
    if turn_idx % 3 == 0:
        tool_payload = (
            '{"success": true, "data": {"gpa": 3.21, "eligible": ["CCE410","CCE420"], '
            '"completed": ["CCE200","CCE210","CCE300"], "credits": 84}}'
        )
        turn_messages = [
            {
                "role": "assistant",
                "content": None,
                "tool_calls": [{
                    "id": f"call_{turn_idx}",
                    "type": "function",
                    "function": {"name": "get_available_courses", "arguments": "{}"},
                }],
            },
            {
                "role": "tool",
                "tool_call_id": f"call_{turn_idx}",
                "name": "get_available_courses",
                "content": tool_payload,
            },
            {"role": "assistant", "content": answer},
        ]
    else:
        turn_messages = [{"role": "assistant", "content": answer}]
    return user_message, turn_messages, _tok(answer)


async def _run_conversation(db: AsyncSession, turns: int, session_id: str) -> list[dict]:
    """Drive ``turns`` turns through the real conversation service, recording the
    prompt size and modelled latency each turn."""
    metrics = []
    for i in range(1, turns + 1):
        user_message, turn_messages, out_tok = _simulate_turn(i)

        context = await cs.build_context(db, USER_ID, session_id)
        prompt_tokens = _count_prompt_tokens(context, user_message)

        await cs.persist_turn(db, USER_ID, session_id, user_message, turn_messages)
        await cs.maybe_compact(db, USER_ID, session_id)

        metrics.append({
            "turn": i,
            "context_msgs": len(context),
            "prompt_tokens": prompt_tokens,
            "latency_ms": round(_model_latency_ms(prompt_tokens, out_tok), 1),
        })
    return metrics


def _report(title: str, metrics: list[dict]) -> None:
    last = metrics[-1]
    peak = max(m["prompt_tokens"] for m in metrics)
    total = sum(m["latency_ms"] for m in metrics)
    print(f"\n=== {title} ({len(metrics)} turns) ===")
    print(f"  peak prompt tokens : {peak}")
    print(f"  last-turn tokens   : {last['prompt_tokens']}")
    print(f"  last-turn latency  : {last['latency_ms']} ms")
    print(f"  total chat latency : {round(total)} ms")
    sample = [m for m in metrics if m["turn"] in (1, 5, 10, 20, len(metrics))]
    for m in sample:
        print(f"    turn {m['turn']:>3}: {m['context_msgs']:>2} msgs, "
              f"{m['prompt_tokens']:>5} tok, {m['latency_ms']:>7} ms")


# --------------------------------------------------------------------------- #
# Tests
# --------------------------------------------------------------------------- #
@pytest.mark.asyncio
async def test_long_conversation_latency_stays_flat(convo_db, monkeypatch):
    """Headline benchmark: compaction keeps a long conversation's per-turn prompt
    bounded, so latency does not grow with conversation length — and is far
    cheaper than the unbounded (no-compaction) baseline."""
    # Stub the summarizer: instant, deterministic, no network.
    async def fake_summary(prior: str, transcript: str) -> str:
        return (prior + " | " if prior else "") + f"[summary of {transcript.count(chr(10)) + 1} lines]"

    from app.services import agent_service
    monkeypatch.setattr(agent_service, "summarize_history", fake_summary)

    TURNS = 40

    # --- Scenario A: bounded (real settings, compaction on) ------------------
    bounded = await _run_conversation(convo_db, TURNS, "bench_bounded")
    _report("BOUNDED (compaction on)", bounded)

    # A summary must have been produced (compaction actually fired).
    summary = await cs._latest_summary(convo_db, USER_ID, "bench_bounded")
    assert summary is not None and summary.content, "compaction never ran"

    # --- Scenario B: unbounded baseline (no compaction, full replay) ---------
    monkeypatch.setattr(settings, "AGENT_COMPACT_THRESHOLD_MESSAGES", 10_000)
    monkeypatch.setattr(settings, "AGENT_HISTORY_WINDOW_MESSAGES", 10_000)
    # Fresh session id so the two scenarios don't share state.
    unbounded = await _run_conversation(convo_db, TURNS, "bench_unbounded")
    _report("UNBOUNDED (no compaction)", unbounded)

    bounded_last = bounded[-1]["prompt_tokens"]
    unbounded_last = unbounded[-1]["prompt_tokens"]
    bounded_early = bounded[4]["prompt_tokens"]  # turn 5

    # 1) Bounded last-turn prompt is close to its early-turn prompt (flat).
    assert bounded_last <= bounded_early * 1.6, (
        f"bounded prompt grew too much: turn5={bounded_early}, last={bounded_last}"
    )
    # 2) Unbounded grows substantially over the same run...
    assert unbounded_last > unbounded[4]["prompt_tokens"] * 3
    # 3) ...and bounded is dramatically cheaper at the tail.
    assert bounded_last < unbounded_last * 0.5, (
        f"compaction gave no tail win: bounded={bounded_last}, unbounded={unbounded_last}"
    )
    # 4) Total modelled latency saved is meaningful.
    bounded_total = sum(m["latency_ms"] for m in bounded)
    unbounded_total = sum(m["latency_ms"] for m in unbounded)
    print(f"\n  >> total latency saved over {TURNS} turns: "
          f"{round(unbounded_total - bounded_total)} ms "
          f"({round(100 * (1 - bounded_total / unbounded_total))}% faster)\n")
    assert bounded_total < unbounded_total


@pytest.mark.asyncio
async def test_context_assembly_overhead_is_small(convo_db):
    """The bookkeeping we added (DB reads + reconstruction) must itself be cheap:
    assembling context should stay well under the model latency it saves."""
    import time

    for i in range(1, 31):
        um, tm, _ = _simulate_turn(i)
        await cs.persist_turn(convo_db, USER_ID, SESSION, um, tm)
        await cs.maybe_compact(convo_db, USER_ID, SESSION)

    samples = []
    for _ in range(20):
        t0 = time.perf_counter()
        await cs.build_context(convo_db, USER_ID, SESSION)
        samples.append((time.perf_counter() - t0) * 1000)
    avg_ms = sum(samples) / len(samples)
    print(f"\n  build_context avg over 30-turn session: {avg_ms:.2f} ms")
    assert avg_ms < 50, f"context assembly too slow: {avg_ms:.2f} ms"


@pytest.mark.asyncio
async def test_tool_results_are_persisted_and_replayed(convo_db):
    """#3: a tool call + its result are stored and faithfully reconstructed into
    the model context (within the recent window), so follow-ups can be grounded
    on already-fetched data without re-calling the tool."""
    # Turn 3 includes a tool call/result in _simulate_turn.
    for i in range(1, 4):
        um, tm, _ = _simulate_turn(i)
        await cs.persist_turn(convo_db, USER_ID, SESSION, um, tm)

    # Stored faithfully: an assistant-with-tool_calls row and a tool row exist.
    from sqlalchemy import select
    rows = (await convo_db.execute(
        select(ConversationLog).where(ConversationLog.session_id == SESSION)
    )).scalars().all()
    assert any(r.role == "tool" and r.name == "get_available_courses" for r in rows)
    assert any(r.role == "assistant" and r.tool_calls for r in rows)

    # Reconstructed into a valid sequence: every assistant tool_call is answered
    # by a following tool message with the same id.
    context = await cs.build_context(convo_db, USER_ID, SESSION)
    open_calls: set[str] = set()
    for m in context:
        if m["role"] == "assistant" and m.get("tool_calls"):
            open_calls.update(tc["id"] for tc in m["tool_calls"])
        if m["role"] == "tool":
            assert m["tool_call_id"] in open_calls
    # The retrieved GPA fact is present in the replayed tool content.
    assert any(m["role"] == "tool" and "3.21" in m["content"] for m in context)


@pytest.mark.asyncio
async def test_ui_history_excludes_internal_rows(convo_db, monkeypatch):
    """The UI transcript shows only user/assistant text — never tool or summary
    rows, even after tool turns and compaction have run."""
    async def fake_summary(prior, transcript):
        return "[s]"

    from app.services import agent_service
    monkeypatch.setattr(agent_service, "summarize_history", fake_summary)

    for i in range(1, 31):
        um, tm, _ = _simulate_turn(i)
        await cs.persist_turn(convo_db, USER_ID, SESSION, um, tm)
        await cs.maybe_compact(convo_db, USER_ID, SESSION)

    history = await cs.get_history(convo_db, USER_ID, SESSION, limit=200)
    assert history, "no displayable history"
    for row in history:
        assert row.role in ("user", "assistant")
        assert not row.tool_calls
        assert row.content
