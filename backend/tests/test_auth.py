"""Auth flow tests against the current API.

Login uses OAuth2 form data (username/password), returns access_token + role(s),
and /register is admin-only. Users are seeded directly via the db_session
fixture so each test runs against a known, isolated state.
"""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.models.user import User
from app.services.auth_service import issue_token, load_user_with_profiles


async def _make_user(db: AsyncSession, email: str, password: str,
                     is_admin: bool = False) -> User:
    user = User(
        email=email,
        hashed_password=hash_password(password),
        is_active=True,
        is_admin=is_admin,
    )
    db.add(user)
    await db.commit()
    # Reload with profile relationships eager-loaded so get_roles()/issue_token
    # don't trigger a lazy load outside the async context.
    return await load_user_with_profiles(db, user.id)


@pytest.mark.asyncio
async def test_login_returns_token(client: AsyncClient, db_session: AsyncSession):
    await _make_user(db_session, "admin@example.com", "pass123", is_admin=True)
    resp = await client.post(
        "/api/auth/login",
        data={"username": "admin@example.com", "password": "pass123"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert "access_token" in body
    assert "admin" in body["roles"]


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, db_session: AsyncSession):
    await _make_user(db_session, "user@example.com", "correct", is_admin=True)
    resp = await client.post(
        "/api/auth/login",
        data={"username": "user@example.com", "password": "wrong"},
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me(client: AsyncClient, db_session: AsyncSession):
    user = await _make_user(db_session, "me@example.com", "pass123", is_admin=True)
    token = issue_token(user, active_role="admin")
    resp = await client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    assert resp.json()["email"] == "me@example.com"


@pytest.mark.asyncio
async def test_protected_route_no_token(client: AsyncClient):
    resp = await client.get("/api/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_register_requires_admin(client: AsyncClient, db_session: AsyncSession):
    """Registration is admin-gated: no token => rejected."""
    resp = await client.post(
        "/api/auth/register",
        json={"email": "x@example.com", "password": "pass123", "role": "student"},
    )
    assert resp.status_code in (401, 403)


@pytest.mark.asyncio
async def test_admin_can_register_user(client: AsyncClient, db_session: AsyncSession):
    admin = await _make_user(db_session, "admin2@example.com", "pass123", is_admin=True)
    token = issue_token(admin, active_role="admin")
    resp = await client.post(
        "/api/auth/register",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "email": "newstudent@example.com",
            "password": "pass123",
            "role": "student",
            "first_name": "New",
            "last_name": "Student",
            "student_number": "T999",
        },
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["email"] == "newstudent@example.com"
