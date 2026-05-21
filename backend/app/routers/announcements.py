from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_auth_context, get_current_user
from app.models.user import User
from app.schemas.announcement import (
    AnnouncementCreate,
    AnnouncementRead,
    AnnouncementUpdate,
)
from app.services import university_service

router = APIRouter(prefix="/api/announcements", tags=["Announcements"])


@router.get("/", response_model=list[AnnouncementRead])
async def list_announcements(
    active_only: bool = True,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    scope = await university_service.build_announcement_scope_for_user(
        db, user, ctx.active_role
    )
    return await university_service.get_announcements(
        db, scope, active_only, skip, limit
    )


@router.post("/", response_model=AnnouncementRead)
async def create_announcement(
    data: AnnouncementCreate,
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    scope = await university_service.build_announcement_scope_for_user(
        db, user, ctx.active_role
    )
    return await university_service.create_announcement(
        db, data.model_dump(exclude_unset=True), scope
    )


@router.put("/{announcement_id}", response_model=AnnouncementRead)
async def update_announcement(
    announcement_id: int,
    data: AnnouncementUpdate,
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    scope = await university_service.build_announcement_scope_for_user(
        db, user, ctx.active_role
    )
    return await university_service.update_announcement(
        db, announcement_id, data.model_dump(exclude_unset=True), scope
    )


@router.delete("/{announcement_id}")
async def delete_announcement(
    announcement_id: int,
    user: User = Depends(get_current_user),
    ctx=Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
):
    scope = await university_service.build_announcement_scope_for_user(
        db, user, ctx.active_role
    )
    await university_service.delete_announcement(db, announcement_id, scope)
    return {"message": "Announcement deleted"}
