from pydantic import BaseModel


class DepartmentCreate(BaseModel):
    name: str
    code: str
    description: str | None = None
    head_of_department: str | None = None
    building: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None


class DepartmentUpdate(BaseModel):
    name: str | None = None
    code: str | None = None
    description: str | None = None
    head_of_department: str | None = None
    building: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None


class DepartmentRead(BaseModel):
    id: int
    name: str
    code: str
    description: str | None = None
    head_of_department: str | None = None
    building: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    faculty_id: int | None = None

    model_config = {"from_attributes": True}
