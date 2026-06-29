"""Student competency model.

Turns a student's completed courses + grades into a per-domain skill fingerprint
(proficiency, exposure, strength), a recommended specialization, and example
careers. Grade-weighted so doing *well* in a domain's courses raises mastery,
while taking *more* of them raises exposure.

The scoring math lives in the pure helper ``_fingerprint_from_passed`` so it is
unit-testable without a database.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.models.course import Course
from app.models.course_section import CourseSection
from app.models.enrollment import StudentEnrollment
from app.models.student import Student
from app.services import skill_taxonomy as tax
from app.services.registration_service import PASSING_GRADES

# 4.0-scale grade points; quality = points / 4.0 in [0, 1].
GRADE_POINTS = {
    "A+": 4.0, "A": 4.0, "A-": 3.7, "B+": 3.3, "B": 3.0, "B-": 2.7,
    "C+": 2.3, "C": 2.0, "C-": 1.7, "D+": 1.3, "D": 1.0, "D-": 0.7, "F": 0.0,
}


def _fingerprint_from_passed(passed: list[tuple[str, str]]) -> dict:
    """Pure scoring: given [(course_code, grade), ...] of passed courses, build
    the per-domain fingerprint. No DB access."""
    mastery_num = {k: 0.0 for k in tax.DOMAIN_KEYS}   # Σ weight * grade_quality
    exposure = {k: 0.0 for k in tax.DOMAIN_KEYS}      # Σ weight

    for code, grade in passed:
        weights = tax.COURSE_DOMAIN_WEIGHTS.get(code)
        if not weights:
            continue
        quality = GRADE_POINTS.get(grade, 0.0) / 4.0
        for dkey, w in weights.items():
            mastery_num[dkey] += w * quality
            exposure[dkey] += w

    max_exposure = max(exposure.values()) if exposure else 0.0
    domains = []
    for k in tax.DOMAIN_KEYS:
        prof = (mastery_num[k] / exposure[k]) if exposure[k] > 0 else 0.0
        exp_norm = (exposure[k] / max_exposure) if max_exposure > 0 else 0.0
        domains.append({
            "key": k,
            "label": tax.DOMAIN_LABELS[k],
            "proficiency": round(prof, 3),     # how well (0–1)
            "exposure": round(exp_norm, 3),    # how much, normalized (0–1)
            "strength": round(prof * exp_norm, 3),
        })

    ranked = sorted(
        [d for d in domains if d["exposure"] > 0],
        key=lambda d: -d["strength"],
    )
    specialization = None
    careers: list[str] = []
    if ranked:
        top = ranked[0]
        specialization = {"key": top["key"], "label": top["label"]}
        careers = tax.CAREERS_BY_DOMAIN.get(top["key"], [])

    return {
        "courses_counted": len(passed),
        "domains": domains,            # fixed taxonomy order — for the radar
        "top_domains": ranked[:3],
        "specialization": specialization,
        "careers": careers,
    }


async def _passed_courses_with_grades(
    db: AsyncSession, student_id: int
) -> list[tuple[str, str]]:
    rows = (await db.execute(
        select(Course.code, StudentEnrollment.grade)
        .join(CourseSection, CourseSection.id == StudentEnrollment.section_id)
        .join(Course, Course.id == CourseSection.course_id)
        .where(StudentEnrollment.student_id == student_id)
        .where(StudentEnrollment.status == "completed")
        .where(StudentEnrollment.grade.in_(PASSING_GRADES))
    )).all()
    return [(code, grade) for code, grade in rows]


async def compute_fingerprint(db: AsyncSession, student_id: int) -> dict:
    student = (await db.execute(
        select(Student).where(Student.id == student_id)
    )).unique().scalar_one_or_none()
    if not student:
        raise NotFoundError("Student not found")
    passed = await _passed_courses_with_grades(db, student_id)
    return _fingerprint_from_passed(passed)


async def proficiency_by_domain(db: AsyncSession, student_id: int) -> dict[str, float]:
    """domain_key -> proficiency (0–1); used by the recommendation engine's
    competency-fit factor."""
    fp = await compute_fingerprint(db, student_id)
    return {d["key"]: d["proficiency"] for d in fp["domains"]}
