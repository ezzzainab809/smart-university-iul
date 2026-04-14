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
    completion_percentage: float
    remaining_courses: list[dict]


class EnrollmentRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    credits: int | None = None
    semester: str
    grade: str | None = None
    status: str

    model_config = {"from_attributes": True}
