from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.faq import FAQCreate, FAQRead, FAQUpdate
from app.services import university_service

router = APIRouter(prefix="/api/faqs", tags=["FAQs"])


@router.get("/", response_model=list[FAQRead])
async def list_faqs(
    category: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await university_service.get_faqs(db, category, skip, limit)


@router.post("/", response_model=FAQRead, dependencies=[Depends(require_admin)])
async def create_faq(data: FAQCreate, db: AsyncSession = Depends(get_db)):
    return await university_service.create_faq(db, data.model_dump())


@router.put(
    "/{faq_id}", response_model=FAQRead, dependencies=[Depends(require_admin)]
)
async def update_faq(
    faq_id: int, data: FAQUpdate, db: AsyncSession = Depends(get_db)
):
    return await university_service.update_faq(
        db, faq_id, data.model_dump(exclude_unset=True)
    )


@router.delete("/{faq_id}", dependencies=[Depends(require_admin)])
async def delete_faq(faq_id: int, db: AsyncSession = Depends(get_db)):
    await university_service.delete_faq(db, faq_id)
    return {"message": "FAQ deleted"}
