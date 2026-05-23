from pydantic import BaseModel


class ScheduleCreate(BaseModel):
    # section_id is the new preferred field; course_id + semester are kept
    # for backward compatibility during the Step 3b rollout. Provide either:
    # if section_id is set, course_id + semester are ignored.
    section_id: int | None = None
    course_id: int | None = None
    semester: str | None = None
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
    section_id: int | None = None
    instructor_name: str | None = None
    day_of_week: str
    start_time: str
    end_time: str
    room: str | None = None
    building: str | None = None

    model_config = {"from_attributes": True}
