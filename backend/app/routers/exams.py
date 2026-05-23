from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.exam import ExamCreate, ExamRead
from app.services import university_service

router = APIRouter(prefix="/api/exams", tags=["Exams"])


@router.get("/", response_model=list[ExamRead])
async def list_exams(
    course_id: int | None = None,
    semester: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    exams = await university_service.get_exams(db, course_id, semester, skip, limit)
    return [
        ExamRead(
            id=e.id,
            course_id=e.course_id,
            course_code=e.course.code if e.course else None,
            course_name=e.course.name if e.course else None,
            semester=e.semester,
            section_id=e.section_id,
            exam_type=e.exam_type,
            exam_date=str(e.exam_date),
            start_time=str(e.start_time),
            end_time=str(e.end_time),
            location=e.location,
        )
        for e in exams
    ]


@router.post("/", response_model=ExamRead, dependencies=[Depends(require_admin)])
async def create_exam(data: ExamCreate, db: AsyncSession = Depends(get_db)):
    exam = await university_service.create_exam(db, data.model_dump())
    return ExamRead(
        id=exam.id,
        course_id=exam.course_id,
        semester=exam.semester,
        section_id=exam.section_id,
        exam_type=exam.exam_type,
        exam_date=str(exam.exam_date),
        start_time=str(exam.start_time),
        end_time=str(exam.end_time),
        location=exam.location,
    )


@router.delete("/{exam_id}", dependencies=[Depends(require_admin)])
async def delete_exam(exam_id: int, db: AsyncSession = Depends(get_db)):
    await university_service.delete_exam(db, exam_id)
    return {"message": "Exam deleted"}
