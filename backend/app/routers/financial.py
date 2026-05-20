from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.financial import TuitionFeeCreate, TuitionFeeRead
from app.services import university_service

router = APIRouter(prefix="/api/financial", tags=["Financial"])


@router.get("/tuition", response_model=list[TuitionFeeRead])
async def list_tuition_fees(
    department_id: int | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await university_service.get_tuition_fees(db, department_id)


@router.post(
    "/tuition", response_model=TuitionFeeRead, dependencies=[Depends(require_admin)]
)
async def create_tuition_fee(
    data: TuitionFeeCreate, db: AsyncSession = Depends(get_db)
):
    return await university_service.create_tuition_fee(db, data.model_dump())
