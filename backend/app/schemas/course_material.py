from datetime import datetime
from pydantic import BaseModel


class CourseMaterialRead(BaseModel):
    id: int
    course_id: int
    course_code: str | None = None
    course_name: str | None = None
    title: str
    description: str | None = None
    filename: str
    content_type: str
    size_bytes: int
    uploaded_at: datetime
    uploader_name: str | None = None

    model_config = {"from_attributes": True}
