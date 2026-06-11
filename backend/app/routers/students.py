from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_student
from app.models.enums import SemesterType, format_semester
from app.models.student import Student
from app.schemas.student import (
    DegreeProgressResponse,
    EnrollmentRead,
    GPAResponse,
    StudentRead,
    TranscriptResponse,
)
from app.schemas.financial import FinancialSummary
from app.services import student_service

router = APIRouter(prefix="/api/students", tags=["Students"])


@router.get("/me/profile", response_model=StudentRead)
async def get_my_profile(student: Student = Depends(get_current_student)):
    return StudentRead(
        id=student.id,
        user_id=student.user_id,
        student_number=student.student_number,
        first_name=student.first_name,
        last_name=student.last_name,
        department_id=student.department_id,
        department_name=student.department.name if student.department else None,
        degree_plan_id=student.degree_plan_id,
        enrollment_year=student.enrollment_year,
    )


@router.get("/me/courses", response_model=list[EnrollmentRead])
async def get_my_courses(
    semester: str | None = None,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    enrollments = await student_service.get_enrolled_courses(
        db, student.id, semester
    )
    return [
        EnrollmentRead(
            id=e.id,
            course_id=e.course_id,
            course_code=e.course.code if e.course else None,
            course_name=e.course.name if e.course else None,
            credits=e.course.credits if e.course else None,
            semester=e.semester,
            grade=e.grade,
            status=e.status,
        )
        for e in enrollments
    ]


@router.get("/me/gpa", response_model=GPAResponse)
async def get_my_gpa(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    return await student_service.calculate_gpa(db, student.id)


@router.get("/me/degree-progress", response_model=DegreeProgressResponse)
async def get_my_degree_progress(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    return await student_service.get_degree_progress(db, student.id)


@router.get("/me/transcript", response_model=TranscriptResponse)
async def get_my_transcript(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    return await student_service.get_student_transcript(db, student.id)


@router.get("/me/financial", response_model=FinancialSummary)
async def get_my_financial(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    return await student_service.get_financial_summary(db, student.id)


@router.get("/me/exams")
async def get_my_exams(
    semester: str | None = None,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    exams = await student_service.get_student_exams(db, student.id, semester)
    return [
        {
            "id": e.id,
            "course_id": e.course_id,
            "course_code": e.course.code if e.course else None,
            "course_name": e.course.name if e.course else None,
            "semester": e.semester,
            "exam_type": e.exam_type,
            "exam_date": str(e.exam_date),
            "start_time": str(e.start_time),
            "end_time": str(e.end_time),
            "location": e.location,
        }
        for e in exams
    ]


@router.get("/me/schedule")
async def get_my_schedule(
    term: SemesterType = Query(..., description="Academic term, e.g. 'Spring'"),
    year: int = Query(..., ge=2000, le=2100, description="Calendar year, e.g. 2026"),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    semester = format_semester(term, year)
    schedules = await student_service.get_student_schedule(db, student.id, semester)
    return [
        {
            "id": s.id,
            "course_code": s.course.code if s.course else None,
            "course_name": s.course.name if s.course else None,
            "instructor": s.instructor_name,
            "day": s.day_of_week,
            "start_time": str(s.start_time),
            "end_time": str(s.end_time),
            "room": s.room,
            "building": s.building,
        }
        for s in schedules
    ]
