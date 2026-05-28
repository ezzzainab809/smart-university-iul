import asyncio

import app.models  # noqa: F401 — registers every model on Base.metadata
from app.database import engine
from app.models.base import Base


async def main() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✓ All tables created from models.")


if __name__ == "__main__":
    asyncio.run(main())
