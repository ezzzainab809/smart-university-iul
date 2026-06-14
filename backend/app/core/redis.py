import asyncio
import json
import logging
from typing import Any

import redis.asyncio as aioredis
from redis.exceptions import RedisError

from app.config import settings

logger = logging.getLogger(__name__)

redis_client: aioredis.Redis | None = None

# Errors that mean "Redis is unreachable/slow" — we treat these as a cache miss
# rather than letting them stall or break a request.
_CACHE_ERRORS = (RedisError, OSError, asyncio.TimeoutError)

# Keep connection attempts snappy so a down Redis can't hang the request path.
_CONNECT_TIMEOUT = 2.0
_OP_TIMEOUT = 2.0


async def init_redis() -> None:
    global redis_client
    redis_client = aioredis.from_url(
        settings.REDIS_URL,
        decode_responses=True,
        socket_connect_timeout=_CONNECT_TIMEOUT,
        socket_timeout=_OP_TIMEOUT,
        retry_on_timeout=False,
    )


async def close_redis() -> None:
    global redis_client
    if redis_client:
        await redis_client.aclose()
        redis_client = None


async def cache_get(key: str) -> Any | None:
    if not redis_client:
        return None
    try:
        value = await redis_client.get(key)
    except _CACHE_ERRORS as e:
        logger.warning("Redis cache_get failed for %r (treating as miss): %s", key, e)
        return None
    if value is None:
        return None
    return json.loads(value)


async def cache_set(key: str, value: Any, ttl: int = 300) -> None:
    if not redis_client:
        return
    try:
        await redis_client.set(key, json.dumps(value), ex=ttl)
    except _CACHE_ERRORS as e:
        logger.warning("Redis cache_set failed for %r (skipping cache): %s", key, e)


async def cache_delete(key: str) -> None:
    if not redis_client:
        return
    try:
        await redis_client.delete(key)
    except _CACHE_ERRORS as e:
        logger.warning("Redis cache_delete failed for %r (skipping): %s", key, e)


async def rate_limit_hit(key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
    """Fixed-window rate limiter. Returns ``(allowed, current_count)``.

    Fails OPEN (allows the request) if Redis is unreachable — availability over
    strictness, matching the cache helpers. Used by the chat endpoints to cap
    abuse of the expensive LLM path (supporting layer of the Permission Firewall, #3)."""
    if not redis_client:
        return True, 0
    try:
        current = await redis_client.incr(key)
        if current == 1:
            await redis_client.expire(key, window_seconds)
        return current <= limit, current
    except _CACHE_ERRORS as e:
        logger.warning("Redis rate_limit_hit failed for %r (allowing): %s", key, e)
        return True, 0
