from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import settings
from app.core.exceptions import BadRequestError, UnauthorizedError

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def validate_password_strength(password: str) -> None:
    """Raise BadRequestError if ``password`` fails our policy.

    Policy: at least 8 chars + lowercase + uppercase + digit + symbol.

    Shared by admin user creation (create_student / create_professor /
    create_dean) and the self-service change-password endpoint so the rules
    can never drift apart between the two paths.
    """
    if len(password) < 8:
        raise BadRequestError(detail="Password must be at least 8 characters.")
    if not any(c.islower() for c in password):
        raise BadRequestError(detail="Password must contain at least one lowercase letter.")
    if not any(c.isupper() for c in password):
        raise BadRequestError(detail="Password must contain at least one uppercase letter.")
    if not any(c.isdigit() for c in password):
        raise BadRequestError(detail="Password must contain at least one number.")
    if not any(not c.isalnum() for c in password):
        raise BadRequestError(
            detail="Password must contain at least one special character (e.g. !@#$%&*)."
        )


def create_access_token(
    data: dict, expires_delta: timedelta | None = None
) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
        return payload
    except JWTError:
        raise UnauthorizedError(detail="Invalid or expired token")


def create_user_access_token(
    user_id: int,
    roles: list[str],
    active_role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Issue a JWT carrying the user's full role list and which role they are
    currently acting as. ``active_role`` MUST be a member of ``roles``."""
    return create_access_token(
        {"sub": str(user_id), "roles": roles, "active_role": active_role},
        expires_delta=expires_delta,
    )
