from datetime import date

from pydantic import BaseModel


class StudentRead(BaseModel):
    id: int
    user_id: int
    student_number: str
    first_name: str
    last_name: str
    department_id: int | None = None
    department_name: str | None = None
    degree_plan_id: int | None = None
    enrollment_year: int
    academic_status: str | None = None
    phone_number: str | None = None
    date_of_birth: date | None = None
    expected_graduation_year: int | None = None
    gender: str | None = None

    model_config = {"from_attributes": True}


class StudentUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    department_id: int | None = None
    degree_plan_id: int | None = None


class GPAResponse(BaseModel):
    gpa: float
    total_credits_earned: int
    total_credits_attempted: int


class DegreeProgressResponse(BaseModel):
    degree_plan_name: str
    total_credits_required: int
    credits_completed: int
    credits_in_progress: int = 0
    completion_percentage: float
    in_progress_courses: list[dict] = []
    remaining_courses: list[dict]


class EnrollmentRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    credits: int | None = None
    semester: str
    section_id: int | None = None
    grade: str | None = None
    status: str

    model_config = {"from_attributes": True}


class TranscriptCourseRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    credits: int | None = None
    semester: str
    section_id: int | None = None
    partial_grade: float | None = None
    attendance_grade: float | None = None
    final_grade: float | None = None
    total_grade: float | None = None
    grade: str | None = None
    status: str

    model_config = {"from_attributes": True}


class SemesterTranscript(BaseModel):
    semester: str
    gpa: float
    credits_earned: int
    credits_attempted: int
    courses: list[TranscriptCourseRead]


class TranscriptResponse(BaseModel):
    cumulative_gpa: float
    total_credits_earned: int
    total_credits_attempted: int
    semesters: list[SemesterTranscript]
