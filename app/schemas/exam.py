from pydantic import BaseModel


class ExamCreate(BaseModel):
    course_id: int
    semester: str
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
    exam_type: str
    exam_date: str
    start_time: str
    end_time: str
    location: str | None = None

    model_config = {"from_attributes": True}
