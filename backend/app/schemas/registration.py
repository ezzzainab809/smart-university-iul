from datetime import date, datetime

from pydantic import BaseModel, Field


class CurrentSemesterRead(BaseModel):
    id: int
    name: str
    type: str
    year: int
    start_date: date
    end_date: date
    registration_opens_at: datetime
    registration_closes_at: datetime
    add_drop_closes_at: datetime
    is_current: bool
    registration_open_now: bool  # convenience flag computed at request time
    student_year_of_study: int | None = None  # the caller's year (1-based), if known

    model_config = {"from_attributes": True}


class SectionRead(BaseModel):
    id: int
    course_id: int
    section_code: str
    semester_id: int
    instructor_id: int | None = None
    instructor_name: str | None = None
    capacity: int
    enrolled_count: int
    seats_left: int

    model_config = {"from_attributes": True}


class EligibleCourseRead(BaseModel):
    course_id: int
    code: str
    name: str
    credits: int
    description: str | None = None
    course_year: int | None = None
    sections: list[SectionRead]


class CartValidateRequest(BaseModel):
    section_ids: list[int]


class CartValidationResponse(BaseModel):
    ok: bool
    errors: list[str]
    warnings: list[str]
    total_credits: int


class RegisterRequest(BaseModel):
    section_ids: list[int]


class RegistrationResultItem(BaseModel):
    enrollment_id: int
    section_id: int
    course_code: str
    course_name: str
    credits: int


class RegistrationResultResponse(BaseModel):
    enrolled: list[RegistrationResultItem]
    total_credits: int


# ── Admin schemas ────────────────────────────────────────────────────────────


class SemesterCreate(BaseModel):
    name: str = Field(..., examples=["Spring 2027"])
    type: str = Field(..., examples=["Spring"])  # Fall/Spring/Summer/Winter
    year: int
    start_date: date
    end_date: date
    registration_opens_at: datetime
    registration_closes_at: datetime
    add_drop_closes_at: datetime
    is_current: bool = False


class SemesterUpdate(BaseModel):
    name: str | None = None
    type: str | None = None
    year: int | None = None
    start_date: date | None = None
    end_date: date | None = None
    registration_opens_at: datetime | None = None
    registration_closes_at: datetime | None = None
    add_drop_closes_at: datetime | None = None
    is_current: bool | None = None


class SemesterAdminRead(BaseModel):
    id: int
    name: str
    type: str
    year: int
    start_date: date
    end_date: date
    registration_opens_at: datetime
    registration_closes_at: datetime
    add_drop_closes_at: datetime
    is_current: bool

    model_config = {"from_attributes": True}


class OpenSemesterResponse(BaseModel):
    semester_id: int
    sections_created: int
    courses_skipped: int  # already had a section
    courses_without_season: int  # listed in degree plans but no offered_seasons entry


class CourseSectionCreate(BaseModel):
    course_id: int
    semester_id: int
    section_code: str = "A"
    instructor_id: int | None = None
    capacity: int = 40


class CourseSectionUpdate(BaseModel):
    section_code: str | None = None
    instructor_id: int | None = None
    capacity: int | None = None


class CourseSectionAdminRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    semester_id: int
    semester_name: str | None = None
    section_code: str
    instructor_id: int | None = None
    instructor_name: str | None = None
    capacity: int
    enrolled_count: int
    seats_left: int


# ── Section setup wizard (Step 6b) ───────────────────────────────────────────


class ScheduleEntryPayload(BaseModel):
    day_of_week: str  # Monday/Tuesday/...
    start_time: str   # "HH:MM" or "HH:MM:SS"
    end_time: str
    room: str | None = None
    building: str | None = None


class ScheduleEntryRead(BaseModel):
    id: int | None = None  # absent for unsaved entries
    day_of_week: str
    start_time: str
    end_time: str
    room: str | None = None
    building: str | None = None


class SectionWithSchedulesUpdate(BaseModel):
    instructor_id: int | None = None
    capacity: int | None = None
    section_code: str | None = None
    schedules: list[ScheduleEntryPayload]


class SectionWithSchedulesRead(BaseModel):
    section: CourseSectionAdminRead
    schedules: list[ScheduleEntryRead]


class CheckConflictsRequest(BaseModel):
    schedules: list[ScheduleEntryPayload]


class SectionConflictItem(BaseModel):
    other_section_id: int
    other_course_code: str | None = None
    other_course_name: str | None = None
    other_section_code: str
    shared_year: int
    day_of_week: str
    start_time: str
    end_time: str
    other_start_time: str
    other_end_time: str
