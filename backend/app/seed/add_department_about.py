"""
One-off: add the `about` column to the departments table on an
already-seeded database, then backfill the about text for each department.
Idempotent — safe to run multiple times.

Run with: python -m app.seed.add_department_about
"""

import asyncio

from sqlalchemy import select, text

from app.database import async_session, engine

# Import every model so SQLAlchemy can resolve string-based relationships.
import app.models  # noqa: F401
from app.models.dean import Dean  # noqa: F401
from app.models.department import Department
from app.models.department_head import DepartmentHead  # noqa: F401
from app.models.faculty import Faculty  # noqa: F401
from app.models.professor import Professor  # noqa: F401


ABOUT_BY_CODE = {
    "CCE": (
        "Computer and Communications Engineering combines computing with communication systems. "
        "Students learn how computers are built, how they talk to each other over networks, and how to "
        "design intelligent and secure systems. Core areas include digital logic, computer architecture, "
        "operating systems, databases, computer networks, software engineering, artificial intelligence, "
        "machine learning, embedded systems, and cybersecurity. Graduates typically work as software "
        "engineers, network architects, ML engineers, embedded systems developers, or security analysts."
    ),
    "CS": (
        "Computer Science focuses on the theory and practice of computing — algorithms, programming "
        "languages, data structures, and software design. The curriculum covers programming "
        "fundamentals, object-oriented design, algorithms, theory of computation, and applied software "
        "development. Graduates pursue careers in software engineering, research, data science, and "
        "academia."
    ),
    "EE": (
        "Electrical Engineering covers the design and analysis of electrical systems, from "
        "low-power electronics to large-scale power grids. Students study circuits, signals, "
        "electromagnetics, power systems, and control. Career paths include power engineering, "
        "electronics design, telecommunications, and renewable energy systems."
    ),
    "ME": (
        "Mechanical Engineering applies physics and materials science to design, analyze, and "
        "manufacture mechanical systems. Topics include thermodynamics, fluid mechanics, dynamics, "
        "materials, manufacturing, and mechatronics. Graduates work in automotive, aerospace, "
        "manufacturing, HVAC, and robotics industries."
    ),
    "BA": (
        "Business Administration prepares students to lead and operate organizations. The "
        "curriculum spans management, finance, accounting, marketing, operations, and strategy. "
        "Graduates pursue roles in management, consulting, banking, entrepreneurship, and corporate "
        "finance."
    ),
}


async def main() -> None:
    async with engine.begin() as conn:
        await conn.execute(
            text("ALTER TABLE departments ADD COLUMN IF NOT EXISTS about TEXT")
        )
        print("Ensured departments.about column exists.")

    async with async_session() as db:
        result = await db.execute(select(Department))
        depts = result.scalars().unique().all()

        updated = []
        for d in depts:
            new_about = ABOUT_BY_CODE.get(d.code)
            if new_about is None:
                print(f"  - {d.code}: no about text defined, skipping")
                continue
            if d.about == new_about:
                print(f"  - {d.code}: already up to date")
                continue
            d.about = new_about
            updated.append(d.code)

        if updated:
            await db.commit()
            print(f"Updated about for: {updated}")
        else:
            print("Nothing to update.")


if __name__ == "__main__":
    asyncio.run(main())
