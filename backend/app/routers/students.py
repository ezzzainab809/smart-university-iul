from datetime import datetime, timezone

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
from app.schemas.registration import (
    CartValidateRequest,
    CartValidationResponse,
    CurrentSemesterRead,
    EligibleCourseRead,
    RegisterRequest,
    RegistrationResultItem,
    RegistrationResultResponse,
    SectionRead,
)
from app.services import registration_service, student_service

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
            section_id=e.section_id,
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


# ── Registration ────────────────────────────────────────────────────────────


def _section_to_read(sec) -> SectionRead:
    instructor_name = None
    if sec.instructor:
        first = getattr(sec.instructor, "first_name", "") or ""
        last = getattr(sec.instructor, "last_name", "") or ""
        instructor_name = f"{first} {last}".strip() or None
    return SectionRead(
        id=sec.id,
        course_id=sec.course_id,
        section_code=sec.section_code,
        semester_id=sec.semester_id,
        instructor_id=sec.instructor_id,
        instructor_name=instructor_name,
        capacity=sec.capacity,
        enrolled_count=sec.enrolled_count,
        seats_left=max(0, sec.capacity - sec.enrolled_count),
    )


@router.get(
    "/me/registration/current-semester", response_model=CurrentSemesterRead
)
async def registration_current_semester(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    sem = await registration_service.get_current_semester(db)
    now = datetime.now(timezone.utc)
    year_of_study = await registration_service.get_student_year_of_study(db, student.id)
    return CurrentSemesterRead(
        id=sem.id,
        name=sem.name,
        type=sem.type,
        year=sem.year,
        start_date=sem.start_date,
        end_date=sem.end_date,
        registration_opens_at=sem.registration_opens_at,
        registration_closes_at=sem.registration_closes_at,
        add_drop_closes_at=sem.add_drop_closes_at,
        is_current=sem.is_current,
        registration_open_now=(
            sem.registration_opens_at <= now < sem.registration_closes_at
        ),
        student_year_of_study=year_of_study,
    )


@router.get(
    "/me/registration/eligible-courses",
    response_model=list[EligibleCourseRead],
)
async def registration_eligible_courses(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    eligibles = await registration_service.get_eligible_courses(db, student.id)
    return [
        EligibleCourseRead(
            course_id=ec.course.id,
            code=ec.course.code,
            name=ec.course.name,
            credits=ec.course.credits,
            description=ec.course.description,
            course_year=ec.course_year,
            sections=[_section_to_read(s) for s in ec.sections],
        )
        for ec in eligibles
    ]


@router.get(
    "/me/registration/sections", response_model=list[SectionRead]
)
async def registration_sections_for_course(
    course_id: int = Query(...),
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    # Reuse get_eligible_courses and pick out the requested course's sections.
    # This keeps eligibility rules consistent with the listing endpoint.
    eligibles = await registration_service.get_eligible_courses(db, student.id)
    for ec in eligibles:
        if ec.course.id == course_id:
            return [_section_to_read(s) for s in ec.sections]
    return []


@router.post(
    "/me/registration/validate", response_model=CartValidationResponse
)
async def registration_validate(
    body: CartValidateRequest,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    result = await registration_service.validate_cart(
        db, student.id, body.section_ids
    )
    return CartValidationResponse(
        ok=result.ok,
        errors=result.errors,
        warnings=result.warnings,
        total_credits=result.total_credits,
    )


@router.post(
    "/me/registration", response_model=RegistrationResultResponse
)
async def registration_register(
    body: RegisterRequest,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    enrollments = await registration_service.register(
        db, student.id, body.section_ids
    )
    items = [
        RegistrationResultItem(
            enrollment_id=e.id,
            section_id=e.section_id,
            course_code=e.course.code if e.course else "",
            course_name=e.course.name if e.course else "",
            credits=e.course.credits if e.course else 0,
        )
        for e in enrollments
    ]
    return RegistrationResultResponse(
        enrolled=items,
        total_credits=sum(i.credits for i in items),
    )


@router.delete("/me/registration/{enrollment_id}")
async def registration_drop(
    enrollment_id: int,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    await registration_service.drop(db, student.id, enrollment_id)
    return {"success": True, "enrollment_id": enrollment_id}
