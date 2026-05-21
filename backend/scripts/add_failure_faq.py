"""
One-off: insert the "What happens if I fail a course?" FAQ into the live DB.
Idempotent — re-running won't duplicate the entry.

Run from backend/:  python -m scripts.add_failure_faq
"""

import asyncio

from sqlalchemy import select

from app.database import async_session

# Force-load all models so SQLAlchemy can resolve cross-table relationships.
import app.models  # noqa: F401
from app.models.dean import Dean  # noqa: F401
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401

from app.models.faq import FAQ
from app.services import university_service


QUESTION = "What happens if I fail a course?"
ANSWER = (
    "If you fail a course, you'll first get a chance to take a make-up exam "
    "during the second session for that course — passing it removes the failure. "
    "If you don't pass the second session either, you'll need to register for "
    "the course again in a later semester and take it from the start. The retake "
    "is a new registration, so you pay tuition for it like any regular course. "
    "Contact the Registrar Office for help with second-session scheduling or "
    "course re-registration."
)
CATEGORY = "Academic"


async def main() -> None:
    async with async_session() as db:
        existing = await db.execute(select(FAQ).where(FAQ.question == QUESTION))
        if existing.unique().scalar_one_or_none() is not None:
            print(f"FAQ already exists, skipping: {QUESTION!r}")
            return

        faq = await university_service.create_faq(
            db,
            {"question": QUESTION, "answer": ANSWER, "category": CATEGORY},
        )
        print(f"Created FAQ id={faq.id}: {faq.question!r}")
        print(f"  category: {faq.category}")
        print(f"  answer: {faq.answer}")


if __name__ == "__main__":
    asyncio.run(main())
