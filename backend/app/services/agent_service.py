import asyncio
import json
import logging
import time
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent_config import AGENT_TOOLS, SYSTEM_INSTRUCTIONS
from app.config import settings
from app.services import content_guard, hcf_router
from app.services.function_executor import FunctionExecutor

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


def _build_messages(
    message: str, conversation_history: list[dict], student_id: int | None
) -> list[dict]:
    """System prompt + capped history + the new user message."""
    auth_status = "Authenticated as student" if student_id else "Not authenticated (public user)"
    today = date.today()
    current_date_str = f"{today.isoformat()} ({today.strftime('%A')})"
    system_prompt = (
        SYSTEM_INSTRUCTIONS
        .replace("{{university_name}}", settings.UNIVERSITY_NAME)
        .replace("{{current_date}}", current_date_str)
        .replace("{{auth_status}}", auth_status)
    )

    max_history = settings.AGENT_MAX_CONTEXT_TURNS * 2
    history_slice = conversation_history[-max_history:] if len(conversation_history) > max_history else conversation_history

    messages = [{"role": "system", "content": system_prompt}]
    # Prompt-injection hardening (#3): if the user message looks like an
    # injection attempt, instruct the model to treat it as data. The firewall
    # is the real enforcement; this is defense-in-depth on the retrieval path.
    flagged, _ = content_guard.harden_user_message(message)
    if flagged:
        messages.append({"role": "system", "content": content_guard.INJECTION_GUARD_NOTE})
    for msg in history_slice:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": message})
    return messages


def _collect_sources(messages: list[dict]) -> list[dict]:
    """Pull RAG citations out of any search_knowledge_base tool results."""
    sources = []
    for msg in messages:
        if msg.get("role") == "tool" and msg.get("name") == "search_knowledge_base":
            try:
                result = json.loads(msg["content"])
                if result.get("found") and result.get("data"):
                    for r in result["data"]:
                        sources.append({
                            "document": r["source"],
                            "relevance_score": r["score"],
                        })
            except (json.JSONDecodeError, KeyError):
                pass
    return sources


async def process_message(
    db: AsyncSession,
    user_id: int,
    student_id: int | None,
    message: str,
    conversation_history: list[dict],
) -> dict:
    start_time = time.time()
    function_call_count = 0

    messages = _build_messages(message, conversation_history, student_id)

    # HCF Layer 3 — route before the expensive call: pick the intent, the active
    # tool subset, and the data scope. The hint nudges the model; the tool subset
    # constrains what it can call.
    decision = await hcf_router.route(message, authenticated=student_id is not None)
    messages.insert(1, {"role": "system", "content": decision.routing_hint})
    tools = decision.tools()

    # Create function executor
    executor = FunctionExecutor(db, student_id)

    # Initial API call
    response = await _make_api_request(messages, tools)

    # Handle tool calls recursively
    response, function_call_count = await _handle_tool_calls(
        response, messages, executor, depth=0, tools=tools
    )

    # Extract final message
    assistant_message = response.choices[0].message.content or ""

    # Collect RAG sources if knowledge base was called
    sources = _collect_sources(messages)

    processing_time = round((time.time() - start_time) * 1000, 1)
    logger.info(
        "Agent processed message: intent=%s, %d function calls, %.1fms",
        decision.intent.value,
        function_call_count,
        processing_time,
    )

    return {
        "response": assistant_message,
        "sources": sources,
        "function_calls_executed": function_call_count,
        "processing_time_ms": processing_time,
        "hcf_routing": decision.summary(),
    }


def _completion_kwargs(messages: list[dict], tools: list | None, stream: bool) -> dict:
    """Assemble create() kwargs. When ``tools`` is empty (e.g. an HCF smalltalk
    route), the tool params are omitted entirely so the model answers directly."""
    kwargs: dict = {
        "model": settings.OPENAI_CHAT_MODEL,
        "messages": messages,
        "temperature": settings.AGENT_TEMPERATURE,
        "max_tokens": settings.AGENT_MAX_TOKENS,
    }
    if tools:
        kwargs["tools"] = tools
        kwargs["tool_choice"] = "auto"
        kwargs["parallel_tool_calls"] = True
    if stream:
        kwargs["stream"] = True
    return kwargs


async def _make_api_request(messages: list[dict], tools: list | None = None):
    if tools is None:
        tools = AGENT_TOOLS

    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            response = await client.chat.completions.create(
                **_completion_kwargs(messages, tools, stream=False)
            )

            # Log token usage
            if response.usage:
                logger.info(
                    "Token usage - input: %d, output: %d, total: %d",
                    response.usage.prompt_tokens,
                    response.usage.completion_tokens,
                    response.usage.total_tokens,
                )

            return response

        except RateLimitError as e:
            if attempt < settings.AGENT_MAX_RETRIES:
                wait_time = 2 ** (attempt + 1)  # 2s, 4s, 8s
                logger.warning(
                    "Rate limited (attempt %d/%d), waiting %ds: %s",
                    attempt + 1,
                    settings.AGENT_MAX_RETRIES,
                    wait_time,
                    e,
                )
                await asyncio.sleep(wait_time)
            else:
                logger.error("Rate limit exceeded after %d retries", settings.AGENT_MAX_RETRIES)
                raise
        except APIError as e:
            logger.error("OpenAI API error: %s", e)
            raise


async def _handle_tool_calls(
    response,
    messages: list[dict],
    executor: FunctionExecutor,
    depth: int,
    tools: list | None = None,
) -> tuple:
    function_call_count = 0

    while response.choices[0].message.tool_calls and depth < settings.AGENT_MAX_FUNCTION_DEPTH:
        tool_calls = response.choices[0].message.tool_calls

        # Append the assistant message with tool calls to messages
        messages.append({
            "role": "assistant",
            "content": response.choices[0].message.content,
            "tool_calls": [
                {
                    "id": tc.id,
                    "type": "function",
                    "function": {
                        "name": tc.function.name,
                        "arguments": tc.function.arguments,
                    },
                }
                for tc in tool_calls
            ],
        })

        # Execute each tool call
        for tc in tool_calls:
            function_name = tc.function.name
            try:
                arguments = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                arguments = {}

            logger.info(
                "Executing function [depth=%d]: %s(%s)",
                depth,
                function_name,
                json.dumps(arguments),
            )

            result = await executor.execute(function_name, arguments)
            function_call_count += 1

            # Append tool result
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "name": function_name,
                "content": result,
            })

        # Call API again with updated messages (same routed tool subset)
        response = await _make_api_request(messages, tools)
        depth += 1

    if depth >= settings.AGENT_MAX_FUNCTION_DEPTH and response.choices[0].message.tool_calls:
        logger.warning("Max function call depth reached (%d)", depth)

    return response, function_call_count


async def process_message_stream(
    db: AsyncSession,
    user_id: int,
    student_id: int | None,
    message: str,
    conversation_history: list[dict],
):
    """Streaming variant of process_message.

    Yields event dicts:
      {"type": "token", "data": <str>}                  incremental answer text
      {"type": "done",  "data": {sources, function_calls_executed, processing_time_ms}}

    Tool calls are resolved transparently: while the model emits tool calls we
    accumulate them from the stream, execute them (sequentially — the executor
    shares one DB session), and loop. Only the final, tool-free completion is
    surfaced to the caller token-by-token.
    """
    start_time = time.time()
    function_call_count = 0
    depth = 0

    messages = _build_messages(message, conversation_history, student_id)

    # HCF Layer 3 — route before streaming (see process_message for rationale).
    decision = await hcf_router.route(message, authenticated=student_id is not None)
    messages.insert(1, {"role": "system", "content": decision.routing_hint})
    tools = decision.tools()

    executor = FunctionExecutor(db, student_id)

    while True:
        stream = await client.chat.completions.create(
            **_completion_kwargs(messages, tools, stream=True)
        )

        content_piece = ""
        tool_acc: dict[int, dict] = {}

        async for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta
            if delta.content:
                content_piece += delta.content
                yield {"type": "token", "data": delta.content}
            if delta.tool_calls:
                for tcd in delta.tool_calls:
                    slot = tool_acc.setdefault(tcd.index, {"id": "", "name": "", "arguments": ""})
                    if tcd.id:
                        slot["id"] = tcd.id
                    if tcd.function and tcd.function.name:
                        slot["name"] += tcd.function.name
                    if tcd.function and tcd.function.arguments:
                        slot["arguments"] += tcd.function.arguments

        # No tool calls (or depth exhausted) -> this was the final answer.
        if not tool_acc or depth >= settings.AGENT_MAX_FUNCTION_DEPTH:
            if tool_acc:
                logger.warning("Max function call depth reached (%d) in stream", depth)
            break

        ordered = [tool_acc[i] for i in sorted(tool_acc)]
        messages.append({
            "role": "assistant",
            "content": content_piece or None,
            "tool_calls": [
                {
                    "id": t["id"],
                    "type": "function",
                    "function": {"name": t["name"], "arguments": t["arguments"]},
                }
                for t in ordered
            ],
        })

        for t in ordered:
            try:
                arguments = json.loads(t["arguments"]) if t["arguments"] else {}
            except json.JSONDecodeError:
                arguments = {}
            logger.info("Streaming function [depth=%d]: %s(%s)", depth, t["name"], json.dumps(arguments))
            result = await executor.execute(t["name"], arguments)
            function_call_count += 1
            messages.append({
                "role": "tool",
                "tool_call_id": t["id"],
                "name": t["name"],
                "content": result,
            })

        depth += 1

    processing_time = round((time.time() - start_time) * 1000, 1)
    logger.info(
        "Agent streamed message: intent=%s, %d function calls, %.1fms",
        decision.intent.value,
        function_call_count,
        processing_time,
    )
    yield {
        "type": "done",
        "data": {
            "sources": _collect_sources(messages),
            "function_calls_executed": function_call_count,
            "processing_time_ms": processing_time,
            "hcf_routing": decision.summary(),
        },
    }
