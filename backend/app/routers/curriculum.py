"""Curriculum Knowledge Graph endpoints (Enhancement #4 — Foundation).

Exposes the structural-truth queries computed by ``curriculum_graph_service``:
prerequisite closures, the student's "available now" frontier, a
prerequisite-respecting graduation forecast, and department/plan structural
analytics (critical path, bottlenecks) for oversight roles.
"""

from fastapi import APIRouter, Depends, Query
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
from app.services import curriculum_graph_service as cg

router = APIRouter(prefix="/api/curriculum", tags=["Curriculum"])


@router.get("/courses/{course_code}/prerequisites")
async def course_prerequisites(
    course_code: str,
    _ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    """Full prerequisite tree + transitive closure + chain depth for a course.
    Available to any authenticated user (it's catalog structure, not personal
    data)."""
    return await cg.get_prerequisite_tree(db, course_code)


@router.get("/me/available")
async def my_available_courses(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Courses the current student is eligible to take right now (all
    prerequisites satisfied), split into in-degree-plan vs. other."""
    return await cg.get_available_courses(db, student.id)


@router.get("/me/recommendations")
async def my_course_recommendations(
    limit: int = Query(5, ge=1, le=20),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Ranked next-course recommendations for the current student: the
    eligible-now frontier scored by an explicit weighted formula (degree
    requirement + structural leverage + competency fit), each with its score
    breakdown and a plain-language reason."""
    return await cg.get_course_recommendations(db, student.id, limit=limit)


@router.get("/me/graduation-path")
async def my_graduation_path(
    max_credits: int = Query(cg.DEFAULT_MAX_CREDITS_PER_SEMESTER, ge=3, le=30),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    """Minimum-semesters graduation forecast for the current student: remaining
    courses, a prerequisite-respecting schedule, and the critical path."""
    return await cg.get_graduation_path(db, student.id, max_credits=max_credits)


@router.get("/bottlenecks")
async def bottleneck_courses(
    department_id: int | None = Query(None),
    limit: int = Query(10, ge=1, le=50),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    """Courses that gate the most downstream work. Oversight roles only
    (department head, dean, admin)."""
    if ctx.active_role not in {"department_head", "dean", "admin"}:
        raise ForbiddenError(detail="Oversight role required")
    return await cg.get_bottleneck_courses(db, department_id=department_id, limit=limit)


@router.get("/me/department/bottlenecks")
async def my_department_bottlenecks(
    limit: int = Query(10, ge=1, le=50),
    head: DepartmentHead = Depends(get_current_department_head),
    db: AsyncSession = Depends(get_db),
):
    """Bottleneck courses scoped to the current department head's department."""
    return await cg.get_bottleneck_courses(
        db, department_id=head.department_id, limit=limit
    )


@router.get("/degree-plans/{degree_plan_id}/structure")
async def degree_plan_structure(
    degree_plan_id: int,
    max_credits: int = Query(cg.DEFAULT_MAX_CREDITS_PER_SEMESTER, ge=3, le=30),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    """Whole-plan structural summary (min semesters, critical path,
    bottlenecks). Oversight roles only."""
    if ctx.active_role not in {"department_head", "dean", "admin"}:
        raise ForbiddenError(detail="Oversight role required")
    return await cg.get_degree_plan_structure(
        db, degree_plan_id, max_credits=max_credits
    )
