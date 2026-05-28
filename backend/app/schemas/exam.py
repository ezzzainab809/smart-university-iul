from pydantic import BaseModel


class ExamCreate(BaseModel):
    # section_id is preferred; course_id + semester are kept for back-compat
    # during the Step 3b rollout.
    section_id: int | None = None
    course_id: int | None = None
    semester: str | None = None
    exam_type: str
    exam_date: str
    start_time: str
    end_time: str
    location: str | None = None


class ExamUpdate(BaseModel):
    exam_type: str | None = None
    exam_date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    location: str | None = None


class ExamRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    semester: str
    section_id: int | None = None
    exam_type: str
    exam_date: str
    start_time: str
    end_time: str
    location: str | None = None

    model_config = {"from_attributes": True}


# ── Professor-facing exam management ────────────────────────────────────────
class ProfessorExamCreate(BaseModel):
    course_id: int
    exam_type: str
    exam_date: str
    start_time: str
    end_time: str
    location: str | None = None


class ProfessorExamUpdate(BaseModel):
    exam_type: str | None = None
    exam_date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    location: str | None = None


class ExamGradeEntry(BaseModel):
    enrollment_id: int
    score: float | None = None


class ExamGradesPayload(BaseModel):
    grades: list[ExamGradeEntry]
