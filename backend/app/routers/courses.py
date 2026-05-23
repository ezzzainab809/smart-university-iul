from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.course import (
    CourseCreate,
    CourseRead,
    CourseUpdate,
    PrerequisiteCreate,
)
from app.services import university_service

router = APIRouter(prefix="/api/courses", tags=["Courses"])


@router.get("/", response_model=list[CourseRead])
async def list_courses(
    department_id: int | None = None,
    semester: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    courses = await university_service.get_all_courses(
        db, department_id, semester, skip, limit
    )
    results = []
    for c in courses:
        prereqs = [
            {
                "id": p.id,
                "course_id": p.course_id,
                "prerequisite_course_id": p.prerequisite_course_id,
                "prerequisite_code": p.prerequisite_course.code if p.prerequisite_course else None,
                "prerequisite_name": p.prerequisite_course.name if p.prerequisite_course else None,
            }
            for p in (c.prerequisites or [])
        ]
        results.append(
            CourseRead(
                id=c.id,
                code=c.code,
                name=c.name,
                description=c.description,
                credits=c.credits,
                department_id=c.department_id,
                department_name=c.department.name if c.department else None,
                offered_seasons=[s.season for s in (c.offered_seasons or [])],
                is_active=c.is_active,
                prerequisites=prereqs,
            )
        )
    return results


@router.get("/{course_id}", response_model=CourseRead)
async def get_course(course_id: int, db: AsyncSession = Depends(get_db)):
    c = await university_service.get_course(db, course_id)
    prereqs = [
        {
            "id": p.id,
            "course_id": p.course_id,
            "prerequisite_course_id": p.prerequisite_course_id,
            "prerequisite_code": p.prerequisite_course.code if p.prerequisite_course else None,
            "prerequisite_name": p.prerequisite_course.name if p.prerequisite_course else None,
        }
        for p in (c.prerequisites or [])
    ]
    return CourseRead(
        id=c.id,
        code=c.code,
        name=c.name,
        description=c.description,
        credits=c.credits,
        department_id=c.department_id,
        department_name=c.department.name if c.department else None,
        offered_seasons=[s.season for s in (c.offered_seasons or [])],
        is_active=c.is_active,
        prerequisites=prereqs,
    )


@router.post("/", response_model=CourseRead, dependencies=[Depends(require_admin)])
async def create_course(data: CourseCreate, db: AsyncSession = Depends(get_db)):
    course = await university_service.create_course(db, data.model_dump())
    return CourseRead(
        id=course.id,
        code=course.code,
        name=course.name,
        description=course.description,
        credits=course.credits,
        department_id=course.department_id,
        offered_seasons=[s.season for s in (course.offered_seasons or [])],
        is_active=course.is_active,
    )


@router.put(
    "/{course_id}", response_model=CourseRead, dependencies=[Depends(require_admin)]
)
async def update_course(
    course_id: int, data: CourseUpdate, db: AsyncSession = Depends(get_db)
):
    course = await university_service.update_course(
        db, course_id, data.model_dump(exclude_unset=True)
    )
    return CourseRead(
        id=course.id,
        code=course.code,
        name=course.name,
        description=course.description,
        credits=course.credits,
        department_id=course.department_id,
        offered_seasons=[s.season for s in (course.offered_seasons or [])],
        is_active=course.is_active,
    )


@router.delete("/{course_id}", dependencies=[Depends(require_admin)])
async def delete_course(course_id: int, db: AsyncSession = Depends(get_db)):
    await university_service.delete_course(db, course_id)
    return {"message": "Course deleted"}


@router.post("/prerequisites", dependencies=[Depends(require_admin)])
async def add_prerequisite(
    data: PrerequisiteCreate, db: AsyncSession = Depends(get_db)
):
    prereq = await university_service.add_prerequisite(
        db, data.course_id, data.prerequisite_course_id
    )
    return {"id": prereq.id, "message": "Prerequisite added"}


@router.delete("/prerequisites/{prerequisite_id}", dependencies=[Depends(require_admin)])
async def remove_prerequisite(
    prerequisite_id: int, db: AsyncSession = Depends(get_db)
):
    await university_service.remove_prerequisite(db, prerequisite_id)
    return {"message": "Prerequisite removed"}
