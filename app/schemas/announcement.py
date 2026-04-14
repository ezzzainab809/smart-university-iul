from datetime import datetime

from pydantic import BaseModel, field_validator


def _strip_tz(v: datetime | None) -> datetime | None:
    if v is not None and v.tzinfo is not None:
        return v.replace(tzinfo=None)
    return v


class AnnouncementCreate(BaseModel):
    title: str
    content: str
    department_id: int | None = None
    priority: str = "medium"
    expires_at: datetime | None = None

    @field_validator("expires_at", mode="before")
    @classmethod
    def strip_expires_tz(cls, v: datetime | None) -> datetime | None:
        return _strip_tz(v)


class AnnouncementUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    department_id: int | None = None
    priority: str | None = None
    is_active: bool | None = None
    expires_at: datetime | None = None

    @field_validator("expires_at", mode="before")
    @classmethod
    def strip_expires_tz(cls, v: datetime | None) -> datetime | None:
        return _strip_tz(v)


class AnnouncementRead(BaseModel):
    id: int
    title: str
    content: str
    department_id: int | None = None
    priority: str
    is_active: bool
    created_at: datetime
    expires_at: datetime | None = None

    model_config = {"from_attributes": True}
