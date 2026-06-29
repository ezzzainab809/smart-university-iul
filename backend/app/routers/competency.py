"""Student Competency Model endpoints (Enhancement #2).

Student self-serve: skill fingerprint, specialization/career recommendation,
at-risk assessment, graduation readiness. Oversight roles get a department
at-risk roster for the HoD/dean dashboards.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError
from app.database import get_db
from app.dependencies import (
    _AuthContext,
    get_auth_context,
    get_current_department_head,
    get_current_student,
)
from app.models.department_head import DepartmentHead
from app.models.student import Student
from app.services import competency_predictor, competency_service

router = APIRouter(prefix="/api/competency", tags=["Competency"])


@router.get("/me/fingerprint")
async def my_fingerprint(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Grade-weighted skill fingerprint for the current student."""
    return await competency_service.get_skill_fingerprint(db, student.id)


@router.get("/me/recommendation")
async def my_recommendation(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Best-fit specialization (+ available next courses) and career alignment."""
    return await competency_service.get_recommendation(db, student.id)


@router.get("/me/risk")
async def my_risk(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Explainable at-risk assessment (+ OULAD model probability when trained)."""
    return await competency_predictor.predict_at_risk(db, student.id)


@router.get("/me/graduation-readiness")
async def my_graduation_readiness(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """On-track / behind assessment against the student's expected timeline."""
    return await competency_predictor.graduation_readiness(db, student.id)


@router.get("/students/{student_id}/risk")
async def student_risk(
    student_id: int,
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    """At-risk assessment for a specific student. Oversight roles only."""
    if ctx.active_role not in {"department_head", "dean", "admin"}:
        raise ForbiddenError(detail="Oversight role required")
    return await competency_predictor.predict_at_risk(db, student_id)


@router.get("/me/department/at-risk")
async def department_at_risk(
    limit: int = Query(50, ge=1, le=200),
    head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Roster of the department's students ranked by risk — feeds the HoD
    dashboard. Returns moderate/high-risk students first."""
    students = (
        await db.execute(
            select(Student).where(Student.department_id == head.department_id).limit(limit)
        )
    ).unique().scalars().all()

    roster = []
    for s in students:
        r = await competency_predictor.predict_at_risk(db, s.id)
        roster.append({
            "student_id": s.id,
            "student_number": s.student_number,
            "name": f"{s.first_name} {s.last_name}",
            "risk_level": r["risk_level"],
            "risk_score": r["risk_score"],
            "cumulative_gpa": r["cumulative_gpa"],
            "top_factor": r["factors"][0]["factor"] if r["factors"] else "none",
        })
    order = {"high": 0, "moderate": 1, "low": 2}
    roster.sort(key=lambda x: (order.get(x["risk_level"], 3), -x["risk_score"]))
    return {
        "department_id": head.department_id,
        "total": len(roster),
        "at_risk_count": sum(1 for x in roster if x["risk_level"] in {"high", "moderate"}),
        "students": roster,
    }
