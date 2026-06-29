"""Chat rate limiting (Permission Firewall #3 — supporting layer).

A FastAPI dependency that caps how many chat/LLM requests a single caller can
make per window, keyed by authenticated user id when a bearer token is present,
otherwise by client IP (so the public/kiosk endpoints are covered too). Backed
by the Redis fixed-window counter; fails open if Redis is down.
"""

import logging

from fastapi import Request

from app.config import settings
from app.core.exceptions import TooManyRequestsError
from app.core.redis import rate_limit_hit
from app.core.security import decode_access_token

logger = logging.getLogger(__name__)


def _caller_identity(request: Request) -> str:
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        try:
            payload = decode_access_token(auth[7:])
            sub = payload.get("sub")
            if sub is not None:
                return f"u:{sub}"
        except Exception:  # noqa: BLE001 — fall back to IP on any decode failure
            pass
    client = request.client
    return f"ip:{client.host if client else 'unknown'}"


async def chat_rate_limit(request: Request) -> None:
    """Dependency: enforce the per-caller chat rate limit. Raises 429 when the
    window budget is exhausted."""
    ident = _caller_identity(request)
    key = f"rl:chat:{ident}"
    allowed, current = await rate_limit_hit(
        key, settings.RATE_LIMIT_CHAT, settings.RATE_LIMIT_WINDOW_SECONDS
    )
    if not allowed:
        logger.warning("rate limit hit for %s (%d in window)", ident, current)
        raise TooManyRequestsError(retry_after=settings.RATE_LIMIT_WINDOW_SECONDS)
