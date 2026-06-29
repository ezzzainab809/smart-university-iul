import asyncio
import json
import logging
import time
from datetime import date

from openai import APIError, AsyncOpenAI, RateLimitError
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent_config import AGENT_TOOLS, SYSTEM_INSTRUCTIONS
from app.config import settings
from app.services import content_guard
from app.services.function_executor import FunctionExecutor

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)


async def process_message(
    db: AsyncSession,
    user_id: int,
    student_id: int | None,
    message: str,
    conversation_history: list[dict],
) -> dict:
    start_time = time.time()
    function_call_count = 0

    # Build system instructions
    auth_status = "Authenticated as student" if student_id else "Not authenticated (public user)"
    today = date.today()
    current_date_str = f"{today.isoformat()} ({today.strftime('%A')})"
    system_prompt = (
        SYSTEM_INSTRUCTIONS
        .replace("{{university_name}}", settings.UNIVERSITY_NAME)
        .replace("{{current_date}}", current_date_str)
        .replace("{{auth_status}}", auth_status)
    )

    # Content guard: if the user message contains prompt-injection patterns,
    # harden the system prompt with a guard note (we harden rather than block to
    # avoid false-positive lockouts). Enforcement stays in deterministic code.
    injection = content_guard.scan_for_injection(message)
    if injection.is_suspicious:
        logger.warning(
            "Prompt-injection patterns in user message: %s", injection.patterns
        )
        system_prompt = system_prompt + "\n\n" + content_guard.INJECTION_GUARD_NOTE

    # Build messages: system + capped history + user message
    max_history = settings.AGENT_MAX_CONTEXT_TURNS * 2
    history_slice = conversation_history[-max_history:] if len(conversation_history) > max_history else conversation_history

    messages = [{"role": "system", "content": system_prompt}]
    for msg in history_slice:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": message})

    # Create function executor
    executor = FunctionExecutor(db, student_id)

    # Initial API call
    response = await _make_api_request(messages)

    # Handle tool calls recursively
    response, function_call_count = await _handle_tool_calls(
        response, messages, executor, depth=0
    )

    # Extract final message
    assistant_message = response.choices[0].message.content or ""

    # Collect RAG sources if knowledge base was called
    sources = []
    for msg in messages:
        if msg.get("role") == "tool" and msg.get("name") == "search_knowledge_base":
            try:
                result = json.loads(msg["content"])
                if result.get("found") and result.get("results"):
                    for r in result["results"]:
                        sources.append({
                            "document": r["source"],
                            "relevance_score": r["relevance"],
                        })
            except (json.JSONDecodeError, KeyError):
                pass

    processing_time = round((time.time() - start_time) * 1000, 1)
    logger.info(
        "Agent processed message: %d function calls, %.1fms",
        function_call_count,
        processing_time,
    )

    return {
        "response": assistant_message,
        "sources": sources,
        "function_calls_executed": function_call_count,
        "processing_time_ms": processing_time,
    }


async def _make_api_request(messages: list[dict], tools: list | None = None):
    if tools is None:
        tools = AGENT_TOOLS

    for attempt in range(settings.AGENT_MAX_RETRIES + 1):
        try:
            response = await client.chat.completions.create(
                model=settings.AGENT_MODEL,
                messages=messages,
                tools=tools,
                tool_choice="auto",
                temperature=settings.AGENT_TEMPERATURE,
                max_tokens=settings.AGENT_MAX_TOKENS,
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

        # Call API again with updated messages
        response = await _make_api_request(messages)
        depth += 1

    if depth >= settings.AGENT_MAX_FUNCTION_DEPTH and response.choices[0].message.tool_calls:
        logger.warning("Max function call depth reached (%d)", depth)

    return response, function_call_count
