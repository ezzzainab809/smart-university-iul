"""Student competency-model endpoints.

Exposes the skill fingerprint (`app.services.competency_service`) over HTTP so
the web app's "My Skills" page can render it. Student-scoped.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_student
from app.models.student import Student
from app.services import competency_service

router = APIRouter(prefix="/api/competency", tags=["Competency"])


@router.get("/me")
async def get_my_competency(
    db: AsyncSession = Depends(get_db),
    student: Student = Depends(get_current_student),
):
    """The authenticated student's competency fingerprint."""
    return await competency_service.compute_fingerprint(db, student.id)
