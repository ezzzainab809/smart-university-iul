"""Professor routes."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.rate_limit import chat_rate_limit
from app.core.sse import sse_response
from app.database import get_db
from app.dependencies import get_current_professor, get_current_user
from app.models.enums import Grade, SemesterType, format_semester
from app.models.professor import Professor
from app.models.user import User
from app.schemas.role_chat import RoleChatRequest, RoleChatResponse
from app.services import role_agent_service
from app.services.professor_service import (
    get_course_students,
    get_professor_courses,
    get_professor_schedule,
    get_professor_profile,
    get_student_academic_info,
    update_student_grade as update_grade,
)

router = APIRouter(prefix="/api/professors", tags=["Professors"])


@router.post("/me/chat", response_model=RoleChatResponse, dependencies=[Depends(chat_rate_limit)])
async def professor_chat(
    data: RoleChatRequest,
    _: Professor = Depends(get_current_professor),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Role-scoped AI assistant for the authenticated professor."""
    result = await role_agent_service.process_role_message(
        db, "professor", user, data.message, [m.model_dump() for m in data.history]
    )
    return RoleChatResponse(**result)


@router.post("/me/chat/stream", dependencies=[Depends(chat_rate_limit)])
async def professor_chat_stream(
    data: RoleChatRequest,
    _: Professor = Depends(get_current_professor),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Streaming (SSE) variant of the professor assistant."""
    history = [m.model_dump() for m in data.history]
    return sse_response(
        role_agent_service.process_role_message_stream(db, "professor", user, data.message, history)
    )


@router.get("/me/profile")
async def get_professor_profile_endpoint(
    professor: Professor = Depends(get_current_professor),
):
    """Get the authenticated professor's profile."""
    async for db in get_db():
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
):
    """Get courses taught by the authenticated professor."""
    async for db in get_db():
        courses = await get_professor_courses(db, professor.id, semester)
        return [
            {
                "id": c.id,
                "code": c.code,
                "name": c.name,
                "description": c.description,
                "credits": c.credits,
                "semester_offered": c.semester_offered,
                "is_active": c.is_active,
            }
            for c in courses
        ]


@router.get("/me/courses/{course_id}/students")
async def get_course_students_endpoint(
    course_id: int,
    semester: SemesterType,
    professor: Professor = Depends(get_current_professor),
):
    """Get students enrolled in a specific course."""
    async for db in get_db():
        # Verify professor teaches this course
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
):
    """Update a student's grade."""
    async for db in get_db():
        enrollment = await update_grade(db, enrollment_id, grade)
        return {
            "success": True,
            "enrollment_id": enrollment.id,
            "grade": enrollment.grade,
        }


@router.get("/me/students/{student_id}/academic")
async def get_student_academic_info_endpoint(
    student_id: int,
    professor: Professor = Depends(get_current_professor),
):
    """Get academic information for a student."""
    async for db in get_db():
        info = await get_student_academic_info(db, student_id)
        return info


@router.get("/me/schedule")
async def get_professor_schedule_endpoint(
    term: SemesterType = Query(..., description="Academic term, e.g. 'Spring'"),
    year: int = Query(..., ge=2000, le=2100, description="Calendar year, e.g. 2026"),
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    """Get teaching schedule for the authenticated professor."""
    schedule = await get_professor_schedule(db, professor.id, term, year)
    return {"semester": format_semester(term, year), "schedule": schedule}
