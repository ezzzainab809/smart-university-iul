from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import BadRequestError, UnauthorizedError
from app.core.security import verify_password
from app.database import get_db
from app.dependencies import get_auth_context, get_current_user, require_admin
from app.models.user import User
from app.schemas.auth import (
    RFIDAuthRequest,
    RegisterRequest,
    RoleSelectionResponse,
    SelectRoleRequest,
    SwitchRoleRequest,
    TokenResponse,
    UserResponse,
)
from app.services.auth_service import (
    authenticate_rfid,
    authenticate_user,
    compute_user_roles,
    issue_token,
    load_user_with_profiles,
    register_user,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        roles=compute_user_roles(user),
        is_active=user.is_active,
        is_admin=user.is_admin,
        rfid_tag=user.rfid_tag,
        created_at=user.created_at,
    )


@router.post("/login", response_model=TokenResponse | RoleSelectionResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """Authenticate by email + password.

    If the user has exactly one role, return a ``TokenResponse`` with that
    role active. If they have more than one, return a ``RoleSelectionResponse``
    asking the frontend to call ``/select-role`` with the chosen role.
    """
    user = await authenticate_user(db, form_data.username, form_data.password)
    roles = compute_user_roles(user)
    if not roles:
        raise UnauthorizedError(detail="User has no assigned roles")
    if len(roles) == 1:
        token = issue_token(user, active_role=roles[0])
        return TokenResponse(access_token=token, role=roles[0], roles=roles)
    return RoleSelectionResponse(user_id=user.id, available_roles=roles)


@router.post("/select-role", response_model=TokenResponse)
async def select_role(data: SelectRoleRequest, db: AsyncSession = Depends(get_db)):
    """Second step for multi-role users: pick which role to activate. The
    password is required again so a captured ``user_id`` from the login response
    can't be used to mint a token without authentication."""
    user = await load_user_with_profiles(db, data.user_id)
    if not user or not verify_password(data.password, user.hashed_password):
        raise UnauthorizedError(detail="Incorrect credentials")
    if not user.is_active:
        raise UnauthorizedError(detail="Account is deactivated")
    roles = compute_user_roles(user)
    if data.role not in roles:
        raise BadRequestError(detail=f"User does not hold the {data.role!r} role")
    token = issue_token(user, active_role=data.role)
    return TokenResponse(access_token=token, role=data.role, roles=roles)


@router.post("/switch-role", response_model=TokenResponse)
async def switch_role(
    data: SwitchRoleRequest,
    user: User = Depends(get_current_user),
):
    """Re-issue a token under a different active role for the currently
    signed-in user. Used by the in-portal role switcher."""
    roles = compute_user_roles(user)
    if data.role not in roles:
        raise BadRequestError(detail=f"User does not hold the {data.role!r} role")
    token = issue_token(user, active_role=data.role)
    return TokenResponse(access_token=token, role=data.role, roles=roles)


@router.post("/register", response_model=UserResponse)
async def register(
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    user = await register_user(db, data)
    return _to_user_response(user)


@router.post("/rfid", response_model=TokenResponse | RoleSelectionResponse)
async def rfid_login(data: RFIDAuthRequest, db: AsyncSession = Depends(get_db)):
    user = await authenticate_rfid(db, data.rfid_tag)
    roles = compute_user_roles(user)
    if not roles:
        raise UnauthorizedError(detail="User has no assigned roles")
    if len(roles) == 1:
        token = issue_token(user, active_role=roles[0], is_rfid=True)
        return TokenResponse(access_token=token, role=roles[0], roles=roles)
    return RoleSelectionResponse(user_id=user.id, available_roles=roles)


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return _to_user_response(current_user)
