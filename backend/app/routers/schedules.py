from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.schemas.schedule import ScheduleCreate, ScheduleRead, ScheduleUpdate
from app.services import university_service

router = APIRouter(prefix="/api/schedules", tags=["Schedules"])


@router.get("/", response_model=list[ScheduleRead])
async def list_schedules(
    course_id: int | None = None,
    semester: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    schedules = await university_service.get_schedules(
        db, course_id, semester, skip, limit
    )
    return [
        ScheduleRead(
            id=s.id,
            course_id=s.course_id,
            course_code=s.course.code if s.course else None,
            course_name=s.course.name if s.course else None,
            semester=s.semester,
            section_id=s.section_id,
            instructor_name=s.instructor_name,
            day_of_week=s.day_of_week,
            start_time=str(s.start_time),
            end_time=str(s.end_time),
            room=s.room,
            building=s.building,
        )
        for s in schedules
    ]


@router.post("/", response_model=ScheduleRead, dependencies=[Depends(require_admin)])
async def create_schedule(data: ScheduleCreate, db: AsyncSession = Depends(get_db)):
    schedule = await university_service.create_schedule(db, data.model_dump())
    return ScheduleRead(
        id=schedule.id,
        course_id=schedule.course_id,
        semester=schedule.semester,
        section_id=schedule.section_id,
        instructor_name=schedule.instructor_name,
        day_of_week=schedule.day_of_week,
        start_time=str(schedule.start_time),
        end_time=str(schedule.end_time),
        room=schedule.room,
        building=schedule.building,
    )


@router.put(
    "/{schedule_id}",
    response_model=ScheduleRead,
    dependencies=[Depends(require_admin)],
)
async def update_schedule(
    schedule_id: int,
    data: ScheduleUpdate,
    db: AsyncSession = Depends(get_db),
):
    schedule = await university_service.update_schedule(
        db, schedule_id, data.model_dump(exclude_unset=True)
    )
    return ScheduleRead(
        id=schedule.id,
        course_id=schedule.course_id,
        semester=schedule.semester,
        section_id=schedule.section_id,
        instructor_name=schedule.instructor_name,
        day_of_week=schedule.day_of_week,
        start_time=str(schedule.start_time),
        end_time=str(schedule.end_time),
        room=schedule.room,
        building=schedule.building,
    )


@router.delete("/{schedule_id}", dependencies=[Depends(require_admin)])
async def delete_schedule(schedule_id: int, db: AsyncSession = Depends(get_db)):
    await university_service.delete_schedule(db, schedule_id)
    return {"message": "Schedule deleted"}
