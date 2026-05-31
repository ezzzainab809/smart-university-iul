from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    role: str = "student"
    first_name: str | None = None
    last_name: str | None = None
    student_number: str | None = None
    department_id: int | None = None
    rfid_tag: str | None = None


class RFIDAuthRequest(BaseModel):
    rfid_tag: str


class TokenResponse(BaseModel):
    """Returned when the user has been authenticated and a session has been
    opened. ``role`` is the currently active role; ``roles`` is the full list of
    roles the user can switch to."""

    access_token: str
    token_type: str = "bearer"
    role: str
    roles: list[str]


class RoleSelectionResponse(BaseModel):
    """Returned by /login when the user holds more than one role and must pick
    which portal to open before a token is issued."""

    needs_role_selection: bool = True
    user_id: int
    available_roles: list[str]


class SelectRoleRequest(BaseModel):
    user_id: int
    password: str
    role: str


class SwitchRoleRequest(BaseModel):
    role: str


class UserResponse(BaseModel):
    id: int
    email: str
    roles: list[str]
    is_active: bool
    is_admin: bool = False
    rfid_tag: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
