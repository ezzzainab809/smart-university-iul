from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.core.exceptions import BadRequestError, NotFoundError, UnauthorizedError
from app.core.security import (
    create_user_access_token,
    hash_password,
    verify_password,
)
from app.models.dean import Dean
from app.models.department_head import DepartmentHead
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.schemas.auth import RegisterRequest


def _user_with_profiles_query():
    """Select the user along with everything ``compute_user_roles`` needs.

    Async SQLAlchemy will not lazy-load relationships outside an awaited call,
    so callers must eagerly load these to safely build the user's role list.
    """
    return (
        select(User)
        .options(
            selectinload(User.student_profile),
            selectinload(User.faculty_member).selectinload(
                FacultyMember.professor_profile
            ),
            selectinload(User.faculty_member).selectinload(FacultyMember.dean_profile),
            selectinload(User.faculty_member).selectinload(
                FacultyMember.department_head_profile
            ),
        )
    )


async def load_user_with_profiles(db: AsyncSession, user_id: int) -> User | None:
    result = await db.execute(_user_with_profiles_query().where(User.id == user_id))
    return result.unique().scalar_one_or_none()


def compute_user_roles(user: User) -> list[str]:
    """Roles in stable order. Requires the user's profile relationships to be
    already loaded — call :func:`load_user_with_profiles` first."""
    return user.get_roles()


async def authenticate_user(db: AsyncSession, email: str, password: str) -> User:
    result = await db.execute(_user_with_profiles_query().where(User.email == email))
    user = result.unique().scalar_one_or_none()
    if not user or not verify_password(password, user.hashed_password):
        raise UnauthorizedError(detail="Incorrect email or password")
    if not user.is_active:
        raise UnauthorizedError(detail="Account is deactivated")
    return user


async def authenticate_rfid(db: AsyncSession, rfid_tag: str) -> User:
    result = await db.execute(
        _user_with_profiles_query().where(User.rfid_tag == rfid_tag)
    )
    user = result.unique().scalar_one_or_none()
    if not user:
        raise NotFoundError(detail="No user found with this RFID tag")
    if not user.is_active:
        raise UnauthorizedError(detail="Account is deactivated")
    return user


def issue_token(user: User, active_role: str, is_rfid: bool = False) -> str:
    roles = compute_user_roles(user)
    if active_role not in roles:
        raise BadRequestError(
            detail=f"User does not hold the {active_role!r} role"
        )
    expires = timedelta(
        minutes=settings.RFID_TOKEN_EXPIRE_MINUTES
        if is_rfid
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    return create_user_access_token(
        user_id=user.id,
        roles=roles,
        active_role=active_role,
        expires_delta=expires,
    )


async def register_user(db: AsyncSession, data: RegisterRequest) -> User:
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.unique().scalar_one_or_none():
        raise BadRequestError(detail="Email already registered")

    if data.rfid_tag:
        existing_rfid = await db.execute(
            select(User).where(User.rfid_tag == data.rfid_tag)
        )
        if existing_rfid.unique().scalar_one_or_none():
            raise BadRequestError(detail="RFID tag already in use")

    is_admin = data.role == "admin"
    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        is_admin=is_admin,
        rfid_tag=data.rfid_tag,
    )
    db.add(user)
    await db.flush()

    if data.role == "student" and data.student_number:
        if data.department_id is not None:
            from app.models.department import Department
            dept = await db.get(Department, data.department_id)
            if not dept:
                raise BadRequestError(
                    detail=f"Department with id {data.department_id} does not exist"
                )
        student = Student(
            user_id=user.id,
            student_number=data.student_number,
            first_name=data.first_name or "",
            last_name=data.last_name or "",
            department_id=data.department_id,
            enrollment_year=2025,
        )
        db.add(student)

    await db.commit()
    refreshed = await load_user_with_profiles(db, user.id)
    if refreshed is None:
        raise NotFoundError(detail="User not found after registration")
    return refreshed
