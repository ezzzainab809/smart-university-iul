"""
One-off: add CCE300 and CCE310 as prerequisites for CCE400 on an
already-seeded database. Idempotent — skips rows that already exist.

Run with: python -m app.seed.add_cce400_prereqs
"""

import asyncio

from sqlalchemy import select

from app.database import async_session

# Import every model so SQLAlchemy can resolve string-based relationships
# (e.g. Department -> Professor) before any query runs.
import app.models  # noqa: F401
from app.models.course import Course, Prerequisite
from app.models.dean import Dean  # noqa: F401
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401


TARGET_CODE = "CCE400"
PREREQ_CODES = ["CCE300", "CCE310"]


async def main() -> None:
    async with async_session() as db:
        result = await db.execute(
            select(Course).where(Course.code.in_([TARGET_CODE, *PREREQ_CODES]))
        )
        by_code = {c.code: c for c in result.scalars().unique().all()}

        missing = [code for code in [TARGET_CODE, *PREREQ_CODES] if code not in by_code]
        if missing:
            print(f"Aborting — missing courses in DB: {missing}")
            return

        target = by_code[TARGET_CODE]

        existing = await db.execute(
            select(Prerequisite).where(Prerequisite.course_id == target.id)
        )
        existing_prereq_ids = {p.prerequisite_course_id for p in existing.scalars().all()}

        added = []
        for code in PREREQ_CODES:
            prereq = by_code[code]
            if prereq.id in existing_prereq_ids:
                print(f"  - {code} already a prerequisite of {TARGET_CODE}, skipping")
                continue
            db.add(Prerequisite(course_id=target.id, prerequisite_course_id=prereq.id))
            added.append(code)

        if added:
            await db.commit()
            print(f"Added prerequisites for {TARGET_CODE}: {added}")
        else:
            print("Nothing to do.")


if __name__ == "__main__":
    asyncio.run(main())
