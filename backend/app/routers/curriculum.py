"""Curriculum knowledge-graph endpoints.

Exposes the prerequisite-DAG analytics and the scored recommendation engine
(`app.services.curriculum_graph_service`) over HTTP so the web app can use them
directly. Catalogue-level reads require any authenticated user; the personalized
endpoints (recommendations, graduation plan) require the student role.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_student, get_current_user
from app.models.student import Student
from app.services import curriculum_graph_service

router = APIRouter(prefix="/api/curriculum", tags=["Curriculum"])


@router.get("/prerequisites/{course_code}")
async def get_prerequisite_tree(
    course_code: str,
    db: AsyncSession = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Direct + transitive prerequisites required before a course."""
    return await curriculum_graph_service.prerequisite_tree(db, course_code)


@router.get("/unlocks/{course_code}")
async def get_course_unlocks(
    course_code: str,
    db: AsyncSession = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Courses this course unlocks (directly and transitively)."""
    return await curriculum_graph_service.course_unlocks(db, course_code)


@router.get("/bottlenecks")
async def get_bottlenecks(
    department_id: int | None = None,
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Courses ranked by how many other courses they transitively unlock."""
    return await curriculum_graph_service.bottleneck_courses(db, department_id, limit)


@router.get("/critical-path")
async def get_critical_path(
    degree_plan_id: int | None = None,
    db: AsyncSession = Depends(get_db),
    _user=Depends(get_current_user),
):
    """Longest prerequisite chain = minimum sequential terms to complete it."""
    return await curriculum_graph_service.critical_path(db, degree_plan_id)


@router.get("/recommendations")
async def get_recommendations(
    top_n: int = Query(5, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
    student: Student = Depends(get_current_student),
):
    """Scored next-course recommendations for the authenticated student."""
    return await curriculum_graph_service.recommend_courses(db, student.id, top_n)


@router.get("/graduation-plan")
async def get_graduation_plan(
    db: AsyncSession = Depends(get_db),
    student: Student = Depends(get_current_student),
):
    """Prerequisite-respecting, credit-capped plan of remaining semesters."""
    return await curriculum_graph_service.min_semester_plan(db, student.id)
