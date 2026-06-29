"""Live smoke test for the curriculum knowledge-graph service.

Run with the database up:
    cd backend
    ./.venv/Scripts/python.exe -m scripts.curriculum_smoke

Prints the prerequisite tree, bottleneck ranking, critical path, and (for the
first seeded student) scored recommendations and a graduation plan.
"""

import asyncio

from sqlalchemy import select

from app.database import async_session
from app.models.student import Student
from app.services import curriculum_graph_service as cg


async def main() -> None:
    async with async_session() as db:
        print("=== prerequisite_tree(CCE410) ===")
        t = await cg.prerequisite_tree(db, "CCE410")
        print("  required before CCE410:", [c["code"] for c in t["all_prerequisites"]])

        print("=== bottleneck_courses (top 5) ===")
        for b in await cg.bottleneck_courses(db, limit=5):
            print(f"  {b['code']:8} unlocks {b['unlocks']:2}  {b['name']}")

        print("=== critical_path ===")
        cp = await cg.critical_path(db)
        print("  minimum sequential terms:", cp["minimum_sequential_terms"])
        print("  chain:", " -> ".join(c["code"] for c in cp["longest_chain"]))

        sid = (await db.execute(select(Student.id).limit(1))).scalar_one_or_none()
        if not sid:
            print("(no students seeded)")
            return

        print(f"=== recommendations (student {sid}) ===")
        for r in await cg.recommend_courses(db, sid, 5):
            print(f"  {r['code']:8} score {r['score']:.3f}  {r['why']}")

        print(f"=== graduation_plan (student {sid}) ===")
        gp = await cg.min_semester_plan(db, sid)
        print("  semesters remaining:", gp["semesters_remaining"])
        for s in gp["plan"]:
            codes = ", ".join(c["code"] for c in s["courses"])
            print(f"   term {s['term']} ({s['credits']} cr): {codes}")
        if gp["blocked_courses"]:
            print("  blocked:", [c["code"] for c in gp["blocked_courses"]])


if __name__ == "__main__":
    asyncio.run(main())
