from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.security import decode_access_token
from app.database import get_db
from app.models.dean import Dean
from app.models.department_head import DepartmentHead
from app.models.faculty_member import FacultyMember
from app.models.professor import Professor
from app.models.student import Student
from app.models.user import User
from app.services.auth_service import load_user_with_profiles

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


class _AuthContext:
    """The decoded JWT for the current request. ``active_role`` is the role the
    user is currently acting as for this session; ``roles`` is everything they
    can switch to."""

    def __init__(self, user_id: int, roles: list[str], active_role: str):
        self.user_id = user_id
        self.roles = roles
        self.active_role = active_role


async def _decode(token: str) -> _AuthContext:
    payload = decode_access_token(token)
    user_id = payload.get("sub")
    if user_id is None:
        raise UnauthorizedError(detail="Invalid token payload")
    roles = payload.get("roles") or []
    active_role = payload.get("active_role")
    if not active_role:
        raise UnauthorizedError(detail="Token missing active_role")
    return _AuthContext(int(user_id), roles, active_role)


async def get_auth_context(token: str = Depends(oauth2_scheme)) -> _AuthContext:
    return await _decode(token)


async def get_current_user(
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> User:
    user = await load_user_with_profiles(db, ctx.user_id)
    if not user or not user.is_active:
        raise UnauthorizedError(detail="User not found or inactive")
    # Sanity check: re-derive roles and confirm active_role is still valid.
    if ctx.active_role not in user.get_roles():
        raise UnauthorizedError(
            detail=f"Active role {ctx.active_role!r} is no longer valid for this user"
        )
    return user


async def get_current_student(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> Student:
    # Authorize by role MEMBERSHIP (not the single active role) so a multi-role
    # user can use every feature of every role they hold in one session.
    if "student" not in ctx.roles:
        raise ForbiddenError(detail="Student access required")
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.unique().scalar_one_or_none()
    if not student:
        raise UnauthorizedError(detail="Student profile not found")
    return student


async def get_current_professor(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> Professor:
    """Requires the user holds the professor role. Returns the professor profile."""
    if "professor" not in ctx.roles:
        raise ForbiddenError(detail="Professor access required")
    result = await db.execute(
        select(Professor)
        .join(FacultyMember, Professor.faculty_member_id == FacultyMember.id)
        .options(selectinload(Professor.department))
        .where(FacultyMember.user_id == user.id)
    )
    professor = result.unique().scalar_one_or_none()
    if not professor:
        raise NotFoundError("Professor profile not found")
    return professor


async def get_current_department_head(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> DepartmentHead:
    if "department_head" not in ctx.roles:
        raise ForbiddenError(detail="Department head access required")
    result = await db.execute(
        select(DepartmentHead)
        .join(FacultyMember, DepartmentHead.faculty_member_id == FacultyMember.id)
        .options(selectinload(DepartmentHead.department))
        .where(FacultyMember.user_id == user.id)
    )
    dept_head = result.unique().scalar_one_or_none()
    if not dept_head:
        raise NotFoundError("Department head profile not found")
    return dept_head


async def get_current_dean(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> Dean:
    if "dean" not in ctx.roles:
        raise ForbiddenError(detail="Dean access required")
    result = await db.execute(
        select(Dean)
        .join(FacultyMember, Dean.faculty_member_id == FacultyMember.id)
        .options(selectinload(Dean.faculty))
        .where(FacultyMember.user_id == user.id)
    )
    dean = result.unique().scalar_one_or_none()
    if not dean:
        raise NotFoundError("Dean profile not found")
    return dean


async def require_admin(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
) -> User:
    if not user.is_admin or "admin" not in ctx.roles:
        raise ForbiddenError(detail="Admin access required")
    return user
