from datetime import date as _date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_professor, get_current_student
from app.models.professor import Professor
from app.models.student import Student
from app.schemas.attendance import (
    RosterEntryRead,
    SaveAttendanceRequest,
    SaveAttendanceResponse,
    SectionRosterRead,
    StudentCourseAttendanceDetailRead,
    StudentCourseAttendanceRead,
    TodayClassRead,
)
from app.services import attendance_service

router = APIRouter(prefix="/api/attendance", tags=["Attendance"])


# ── Professor ────────────────────────────────────────────────────────────


@router.get(
    "/professor/classes-today",
    response_model=list[TodayClassRead],
)
async def professor_classes_today(
    date: _date | None = Query(None, description="Defaults to today (UTC)."),
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    data = await attendance_service.get_classes_today_for_professor(
        db, professor.id, date,
    )
    return [TodayClassRead(**d) for d in data]


@router.get(
    "/professor/sections/{section_id}/roster",
    response_model=SectionRosterRead,
)
async def professor_section_roster(
    section_id: int,
    date: _date = Query(..., description="Session date, e.g. 2026-05-25"),
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    data = await attendance_service.get_section_roster_with_attendance(
        db, professor.id, section_id, date,
    )
    return SectionRosterRead(
        section_id=data["section_id"],
        course_code=data["course_code"],
        course_name=data["course_name"],
        section_code=data["section_code"],
        session_date=data["session_date"],
        students=[RosterEntryRead(**s) for s in data["students"]],
    )


@router.post(
    "/professor/sections/{section_id}/save",
    response_model=SaveAttendanceResponse,
)
async def professor_save_attendance(
    section_id: int,
    payload: SaveAttendanceRequest,
    professor: Professor = Depends(get_current_professor),
    db: AsyncSession = Depends(get_db),
):
    saved = await attendance_service.save_attendance(
        db, professor.id, professor.faculty_member.user_id,
        section_id, payload.session_date,
        [e.model_dump() for e in payload.entries],
    )
    return SaveAttendanceResponse(saved=saved, session_date=payload.session_date)


# ── Student ──────────────────────────────────────────────────────────────


@router.get(
    "/student/summary",
    response_model=list[StudentCourseAttendanceRead],
)
async def student_attendance_summary(
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    data = await attendance_service.get_student_attendance_summary(db, student.id)
    return [StudentCourseAttendanceRead(**d) for d in data]


@router.get(
    "/student/courses/{course_id}",
    response_model=StudentCourseAttendanceDetailRead,
)
async def student_attendance_for_course(
    course_id: int,
    student: Student = Depends(get_current_student),
    db: AsyncSession = Depends(get_db),
):
    data = await attendance_service.get_student_attendance_for_course(
        db, student.id, course_id,
    )
    return StudentCourseAttendanceDetailRead(**data)
