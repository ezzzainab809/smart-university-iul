"""Server-Sent Events helper for streaming chat endpoints."""

import json

from fastapi.responses import StreamingResponse

# Headers that keep SSE flowing through proxies without buffering.
SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def sse_response(event_iterator) -> StreamingResponse:
    """Wrap an async iterator of JSON-serializable event dicts as an SSE stream."""
    async def gen():
        async for event in event_iterator:
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream", headers=SSE_HEADERS)
