from pydantic import BaseModel


class ScheduleCreate(BaseModel):
    course_id: int
    semester: str
    instructor_name: str | None = None
    day_of_week: str
    start_time: str
    end_time: str
    room: str | None = None
    building: str | None = None


class ScheduleUpdate(BaseModel):
    instructor_name: str | None = None
    day_of_week: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    room: str | None = None
    building: str | None = None


class ScheduleRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    semester: str
    instructor_name: str | None = None
    day_of_week: str
    start_time: str
    end_time: str
    room: str | None = None
    building: str | None = None

    model_config = {"from_attributes": True}
