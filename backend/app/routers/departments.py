from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.department import DepartmentCreate, DepartmentRead, DepartmentUpdate
from app.services import university_service

router = APIRouter(prefix="/api/departments", tags=["Departments"])


@router.get("/", response_model=list[DepartmentRead])
async def list_departments(db: AsyncSession = Depends(get_db)):
    return await university_service.get_all_departments(db)


@router.get("/{department_id}", response_model=DepartmentRead)
async def get_department(department_id: int, db: AsyncSession = Depends(get_db)):
    return await university_service.get_department(db, department_id)


@router.post("/", response_model=DepartmentRead, dependencies=[Depends(require_admin)])
async def create_department(
    data: DepartmentCreate, db: AsyncSession = Depends(get_db)
):
    return await university_service.create_department(db, data.model_dump())


@router.put(
    "/{department_id}",
    response_model=DepartmentRead,
    dependencies=[Depends(require_admin)],
)
async def update_department(
    department_id: int,
    data: DepartmentUpdate,
    db: AsyncSession = Depends(get_db),
):
    return await university_service.update_department(
        db, department_id, data.model_dump(exclude_unset=True)
    )


@router.delete("/{department_id}", dependencies=[Depends(require_admin)])
async def delete_department(department_id: int, db: AsyncSession = Depends(get_db)):
    await university_service.delete_department(db, department_id)
    return {"message": "Department deleted"}
