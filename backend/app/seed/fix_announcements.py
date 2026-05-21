"""
One-off: fix stale announcements on an already-seeded database.
- Marks past-event announcements as inactive (is_active=False)
- Sets expires_at on still-valid announcements
Idempotent — safe to run multiple times.

Run with: python -m app.seed.fix_announcements
"""

import asyncio
from datetime import datetime

from sqlalchemy import select

from app.database import async_session
import app.models  # noqa: F401
from app.models.announcement import Announcement
from app.models.dean import Dean  # noqa: F401
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401


EXPIRED_TITLES = [
    "Parking Lot Maintenance",
    "Career Fair - April",
    "Spring Registration Open",
]

ACTIVE_EXPIRES = {
    "Midterm Exam Schedule Published": datetime(2026, 6, 30),
    "Library Extended Hours": datetime(2026, 6, 30),
}


async def main() -> None:
    async with async_session() as db:
        result = await db.execute(select(Announcement))
        announcements = result.unique().scalars().all()

        changed = []
        for ann in announcements:
            if ann.title in EXPIRED_TITLES:
                if ann.is_active:
                    ann.is_active = False
                    changed.append(f"deactivated: {ann.title}")
            elif ann.title in ACTIVE_EXPIRES:
                target = ACTIVE_EXPIRES[ann.title]
                if ann.expires_at != target:
                    ann.expires_at = target
                    changed.append(f"set expires_at on: {ann.title}")

        if changed:
            await db.commit()
            for c in changed:
                print(f"  - {c}")
            print("Done.")
        else:
            print("Nothing to update.")


if __name__ == "__main__":
    asyncio.run(main())
