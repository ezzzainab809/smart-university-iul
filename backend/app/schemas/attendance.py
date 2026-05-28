from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

AttendanceStatus = Literal["present", "absent", "late", "excused"]


class TodayClassRead(BaseModel):
    section_id: int
    course_id: int
    course_code: str
    course_name: str
    section_code: str
    day_of_week: str
    start_time: str
    end_time: str
    room: str | None = None
    building: str | None = None
    enrolled_count: int


class RosterEntryRead(BaseModel):
    enrollment_id: int
    student_id: int
    student_number: str
    first_name: str
    last_name: str
    status: AttendanceStatus  # current status for the requested session_date
    notes: str | None = None


class SectionRosterRead(BaseModel):
    section_id: int
    course_code: str
    course_name: str
    section_code: str
    session_date: date
    students: list[RosterEntryRead]


class AttendanceEntryWrite(BaseModel):
    enrollment_id: int
    status: AttendanceStatus
    notes: str | None = None


class SaveAttendanceRequest(BaseModel):
    session_date: date
    entries: list[AttendanceEntryWrite]


class SaveAttendanceResponse(BaseModel):
    saved: int
    session_date: date


# Student-facing


class StudentCourseAttendanceRead(BaseModel):
    course_id: int
    course_code: str
    course_name: str
    total_sessions: int
    present: int
    absent: int
    late: int
    excused: int
    attendance_pct: float  # 0-100


class AttendanceSessionRead(BaseModel):
    session_date: date
    status: AttendanceStatus
    notes: str | None = None


class StudentCourseAttendanceDetailRead(BaseModel):
    course_id: int
    course_code: str
    course_name: str
    sessions: list[AttendanceSessionRead]
