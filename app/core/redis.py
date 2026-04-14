import json
from typing import Any

import redis.asyncio as aioredis

from app.config import settings

redis_client: aioredis.Redis | None = None


async def init_redis() -> None:
    global redis_client
    redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)


async def close_redis() -> None:
    global redis_client
    if redis_client:
        await redis_client.close()
        redis_client = None


async def cache_get(key: str) -> Any | None:
    if not redis_client:
        return None
    value = await redis_client.get(key)
    if value is None:
        return None
    return json.loads(value)


async def cache_set(key: str, value: Any, ttl: int = 300) -> None:
    if not redis_client:
        return
    await redis_client.set(key, json.dumps(value), ex=ttl)


async def cache_delete(key: str) -> None:
    if not redis_client:
        return
    await redis_client.delete(key)
