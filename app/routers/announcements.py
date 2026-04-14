from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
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
    db: AsyncSession = Depends(get_db),
):
    return await university_service.get_announcements(db, active_only, skip, limit)


@router.post(
    "/", response_model=AnnouncementRead, dependencies=[Depends(require_admin)]
)
async def create_announcement(
    data: AnnouncementCreate, db: AsyncSession = Depends(get_db)
):
    return await university_service.create_announcement(db, data.model_dump())


@router.put(
    "/{announcement_id}",
    response_model=AnnouncementRead,
    dependencies=[Depends(require_admin)],
)
async def update_announcement(
    announcement_id: int,
    data: AnnouncementUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await university_service.update_announcement(
        db, announcement_id, data.model_dump(exclude_unset=True)
    )


@router.delete("/{announcement_id}", dependencies=[Depends(require_admin)])
async def delete_announcement(
    announcement_id: int, db: AsyncSession = Depends(get_db)
):
    await university_service.delete_announcement(db, announcement_id)
    return {"message": "Announcement deleted"}
