from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.campus_location import (
    CampusLocationCreate,
    CampusLocationRead,
    CampusLocationUpdate,
)
from app.services import university_service

router = APIRouter(prefix="/api/campus-locations", tags=["Campus Locations"])


@router.get("/", response_model=list[CampusLocationRead])
async def list_campus_locations(
    location_type: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await university_service.get_campus_locations(
        db, location_type, skip, limit
    )


@router.post(
    "/", response_model=CampusLocationRead, dependencies=[Depends(require_admin)]
)
async def create_campus_location(
    data: CampusLocationCreate, db: AsyncSession = Depends(get_db)
):
    return await university_service.create_campus_location(db, data.model_dump())


@router.put(
    "/{location_id}",
    response_model=CampusLocationRead,
    dependencies=[Depends(require_admin)],
)
async def update_campus_location(
    location_id: int,
    data: CampusLocationUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await university_service.update_campus_location(
        db, location_id, data.model_dump(exclude_unset=True)
    )


@router.delete("/{location_id}", dependencies=[Depends(require_admin)])
async def delete_campus_location(
    location_id: int, db: AsyncSession = Depends(get_db)
):
    await university_service.delete_campus_location(db, location_id)
    return {"message": "Campus location deleted"}
