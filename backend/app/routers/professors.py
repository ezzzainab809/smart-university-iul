"""Professor routes."""

from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_professor
from app.models.enums import Grade, SemesterType
from app.models.professor import Professor
from app.schemas.exam import (
    ExamGradesPayload,
    ProfessorExamCreate,
    ProfessorExamUpdate,
)
from app.services.professor_service import (
    get_course_students,
    get_professor_courses,
    get_professor_schedule,
    get_professor_profile,
    get_student_academic_info,
    update_student_grade as update_grade,
)
from app.services import professor_service

router = APIRouter(prefix="/api/professors", tags=["Professors"])


@router.get("/me/profile")
async def get_professor_profile_endpoint(
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Get the authenticated professor's profile."""
    prof = await get_professor_profile(db, professor.id)
    return {
        "id": prof.id,
        "employee_id": prof.employee_id,
        "first_name": prof.first_name,
        "last_name": prof.last_name,
        "title": prof.title,
        "specialization": prof.specialization,
        "office_location": prof.office_location,
        "department": {
            "id": prof.department.id,
            "name": prof.department.name,
            "code": prof.department.code,
        } if prof.department else None,
        "email": prof.user.email if prof.user else None,
    }


@router.get("/me/courses")
async def get_professor_courses_endpoint(
    semester: Optional[SemesterType] = None,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Get courses taught by the authenticated professor."""
    courses = await get_professor_courses(db, professor.id, semester)
    return [
        {
            "id": c.id,
            "code": c.code,
            "name": c.name,
            "description": c.description,
            "credits": c.credits,
            "offered_seasons": [s.season for s in (c.offered_seasons or [])],
            "is_active": c.is_active,
        }
        for c in courses
    ]


@router.get("/me/courses/{course_id}/students")
async def get_course_students_endpoint(
    course_id: int,
    semester: SemesterType,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Get students enrolled in a specific course."""
    courses = await get_professor_courses(db, professor.id, semester)
    course_ids = [c.id for c in courses]
    if course_id not in course_ids:
        return {"error": "You don't teach this course"}

    students = await get_course_students(db, course_id, semester)
    return {"students": students}


@router.put("/me/grades/{enrollment_id}")
async def update_grade_endpoint(
    enrollment_id: int,
    grade: Grade,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Update a student's grade."""
    enrollment = await update_grade(db, enrollment_id, grade, professor.id)
    return {
        "success": True,
        "enrollment_id": enrollment.id,
        "grade": enrollment.grade,
    }


@router.get("/me/students/{student_id}/academic")
async def get_student_academic_info_endpoint(
    student_id: int,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Get academic information for a student."""
    return await get_student_academic_info(db, student_id)


@router.get("/me/schedule")
async def get_professor_schedule_endpoint(
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Teaching schedule for the authenticated professor (current semester)."""
    from sqlalchemy import select
    from app.models.semester import Semester

    current_sem = (await db.execute(
        select(Semester).where(Semester.is_current == True)
    )).unique().scalar_one_or_none()
    schedule = await get_professor_schedule(db, professor.id, None)
    return {
        "semester": current_sem.name if current_sem else None,
        "schedule": schedule,
    }


@router.get("/me/dashboard")
async def get_professor_dashboard_endpoint(
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Everything the professor dashboard needs in one call."""
    return await professor_service.get_professor_dashboard(db, professor.id)


# ─── Exams ──────────────────────────────────────────────────────────────────

@router.get("/me/exams")
async def list_my_exams_endpoint(
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """All exams for the professor's current-semester courses."""
    return await professor_service.list_professor_exams(db, professor.id)


@router.post("/me/exams")
async def create_my_exam_endpoint(
    data: ProfessorExamCreate,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Schedule an exam for one of the professor's courses."""
    return await professor_service.create_professor_exam(
        db, professor.id, **data.model_dump()
    )


@router.put("/me/exams/{exam_id}")
async def update_my_exam_endpoint(
    exam_id: int,
    data: ProfessorExamUpdate,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Update an exam the professor owns."""
    return await professor_service.update_professor_exam(
        db, professor.id, exam_id, **data.model_dump(exclude_unset=True)
    )


@router.delete("/me/exams/{exam_id}")
async def delete_my_exam_endpoint(
    exam_id: int,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Delete an exam the professor owns."""
    await professor_service.delete_professor_exam(db, professor.id, exam_id)
    return {"success": True}


@router.get("/me/exams/{exam_id}/grades")
async def get_exam_grade_sheet_endpoint(
    exam_id: int,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Roster + each student's current score for this exam's grade component."""
    return await professor_service.get_exam_grade_sheet(db, professor.id, exam_id)


@router.put("/me/exams/{exam_id}/grades")
async def save_exam_grades_endpoint(
    exam_id: int,
    payload: ExamGradesPayload,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Enter/update student scores for this exam (writes the mapped component)."""
    entries = [g.model_dump() for g in payload.grades]
    return await professor_service.save_exam_grades(
        db, professor.id, exam_id, entries
    )
