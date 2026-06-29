from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.models.enums import UserRole

Priority = Literal["low", "normal", "high"]


def _strip_tz(v: datetime | None) -> datetime | None:
    if v is not None and v.tzinfo is not None:
        return v.replace(tzinfo=None)
    return v


class ScopedAnnouncementCreate(BaseModel):
    """Body for dean/department-head announcement creation, where the scope
    (faculty/department) is derived from the authenticated user, not the body."""

    title: str
    content: str
    priority: Priority = "normal"


class AnnouncementCreate(BaseModel):
    title: str
    content: str
    priority: Priority = "normal"
    expires_at: datetime | None = None

    # Targeting — all optional; NULL/empty means "no constraint on this axis"
    target_roles: list[UserRole] = Field(default_factory=list)
    faculty_id: int | None = None
    department_id: int | None = None
    course_id: int | None = None
    target_year: int | None = Field(default=None, ge=1, le=7)

    @field_validator("expires_at", mode="after")
    @classmethod
    def strip_expires_tz(cls, v: datetime | None) -> datetime | None:
        return _strip_tz(v)


class AnnouncementUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    priority: Priority | None = None
    is_active: bool | None = None
    expires_at: datetime | None = None

    target_roles: list[UserRole] | None = None
    faculty_id: int | None = None
    department_id: int | None = None
    course_id: int | None = None
    target_year: int | None = Field(default=None, ge=1, le=7)

    @field_validator("expires_at", mode="after")
    @classmethod
    def strip_expires_tz(cls, v: datetime | None) -> datetime | None:
        return _strip_tz(v)


class AnnouncementRead(BaseModel):
    id: int
    title: str
    content: str
    priority: Priority
    is_active: bool
    created_at: datetime
    expires_at: datetime | None = None

    target_roles: list[UserRole] = Field(default_factory=list)
    faculty_id: int | None = None
    department_id: int | None = None
    course_id: int | None = None
    target_year: int | None = None
    created_by_user_id: int | None = None

    model_config = {"from_attributes": True}
