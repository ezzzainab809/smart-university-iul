"""Offline skill extraction for the Student Competency Model (Enhancement #2).

Tags every course in the catalog with skills from the fixed taxonomy
(``app.services.skill_taxonomy``) using the LLM, then writes the result to
``app/seed/generated/course_skills.json``. This runs once (re-run when the
catalog or taxonomy changes); the artifact is committed so the competency model
is reproducible and needs no LLM at request time.

Usage:
    python -m app.seed.seed_skills
"""

import asyncio
import json
import logging
from pathlib import Path

from openai import AsyncOpenAI
from sqlalchemy import select

from app.config import settings
from app.database import async_session, engine
from app.models.course import Course
from app.services import skill_taxonomy as tax

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed_skills")

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

OUT_PATH = Path(__file__).resolve().parent / "generated" / "course_skills.json"

_SKILL_LIST = "\n".join(
    f"- {skill} ({tax.DOMAIN_LABELS[tax.SKILL_TO_DOMAIN[skill]]})"
    for skill in tax.ALL_SKILLS
)

_PROMPT = """You tag a university course with the skills it teaches, chosen ONLY from this fixed list:

{skills}

Course: {code} — {name}
Description: {desc}

Return a JSON object mapping each RELEVANT skill (from the list above, exact id in parentheses-free form, e.g. "machine-learning") to a weight 0.1–1.0 indicating how central that skill is to the course. Include only skills the course genuinely teaches (typically 2–6). If none apply, return {{}}. Respond with ONLY the JSON object."""


async def _extract(code: str, name: str, desc: str | None) -> dict[str, float]:
    prompt = _PROMPT.format(skills=_SKILL_LIST, code=code, name=name, desc=desc or "(no description)")
    resp = await client.chat.completions.create(
        model=settings.OPENAI_CHAT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.0,
        response_format={"type": "json_object"},
    )
    raw = json.loads(resp.choices[0].message.content or "{}")
    # keep only valid taxonomy skills, clamp weights
    return {
        s: max(0.1, min(1.0, float(w)))
        for s, w in raw.items()
        if s in tax.SKILL_TO_DOMAIN
    }


async def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    async with async_session() as db:
        courses = (await db.execute(select(Course))).unique().scalars().all()
    logger.info("Extracting skills for %d courses...", len(courses))

    result: dict[str, dict[str, float]] = {}
    for c in courses:
        try:
            skills = await _extract(c.code, c.name, c.description)
        except Exception as e:  # noqa: BLE001 — log and fall back per course
            logger.warning("  %s failed (%s); using heuristic", c.code, e)
            skills = tax.heuristic_skills_for(c.name, c.description)
        result[c.code] = skills
        logger.info("  %s -> %s", c.code, ", ".join(skills) or "(none)")

    OUT_PATH.write_text(json.dumps(result, indent=2, sort_keys=True), encoding="utf-8")
    logger.info("Wrote %s (%d courses)", OUT_PATH, len(result))
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
