"""
One-off: broaden FAQ answer text so search_faq (ILIKE substring) matches
common synonyms users actually type.

Run from backend/:  python -m scripts.update_faq_synonyms
"""

import asyncio

from app.database import async_session

# Force-load all models so SQLAlchemy can resolve cross-table relationships
# (mirrors the import block in app/seed/seed_main.py).
import app.models  # noqa: F401
from app.models.dean import Dean  # noqa: F401
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401

from app.services import university_service


UPDATES: dict[int, str] = {
    4: (
        "Students must maintain a cumulative GPA of 2.0 or above. "
        "Falling below 2.0 places students on academic probation; "
        "persistent low performance can result in suspension, dismissal, "
        "or being expelled (kicked out) from the university."
    ),
    7: (
        "Scholarship applications (also known as financial aid, tuition "
        "assistance, or grants) open each semester. Visit Student Affairs "
        "for details on eligibility and how to apply."
    ),
}


async def main() -> None:
    async with async_session() as db:
        for faq_id, answer in UPDATES.items():
            faq = await university_service.update_faq(db, faq_id, {"answer": answer})
            print(f"Updated FAQ {faq_id}: {faq.question!r}")
            print(f"  -> {faq.answer}")


if __name__ == "__main__":
    asyncio.run(main())
