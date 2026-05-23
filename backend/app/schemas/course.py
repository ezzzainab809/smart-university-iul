from pydantic import BaseModel


class CourseCreate(BaseModel):
    code: str
    name: str
    description: str | None = None
    credits: int
    department_id: int
    offered_seasons: list[str] | None = None  # e.g. ["Fall", "Spring"]


class CourseUpdate(BaseModel):
    code: str | None = None
    name: str | None = None
    description: str | None = None
    credits: int | None = None
    department_id: int | None = None
    offered_seasons: list[str] | None = None
    is_active: bool | None = None


class PrerequisiteRead(BaseModel):
    id: int
    course_id: int
    prerequisite_course_id: int
    prerequisite_code: str | None = None
    prerequisite_name: str | None = None

    model_config = {"from_attributes": True}


class CourseRead(BaseModel):
    id: int
    code: str
    name: str
    description: str | None = None
    credits: int
    department_id: int
    department_name: str | None = None
    offered_seasons: list[str] = []
    is_active: bool
    prerequisites: list[PrerequisiteRead] = []

    model_config = {"from_attributes": True}


class PrerequisiteCreate(BaseModel):
    course_id: int
    prerequisite_course_id: int
