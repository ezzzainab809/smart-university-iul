from datetime import time
from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import DayOfWeekEnum


class Schedule(Base):
    __tablename__ = "schedules"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    section_id: Mapped[int] = mapped_column(
        ForeignKey("course_sections.id", ondelete="CASCADE"),
        index=True,
    )
    instructor_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    day_of_week: Mapped[str] = mapped_column(DayOfWeekEnum)
    start_time: Mapped[time] = mapped_column()
    end_time: Mapped[time] = mapped_column()
    room: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    building: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    section = relationship("CourseSection", lazy="joined")

    # ── Backward-compat read-only proxies (see StudentEnrollment for context).
    @property
    def course_id(self) -> int | None:
        return self.section.course_id if self.section else None

    @property
    def course(self):
        return self.section.course if self.section else None

    @property
    def semester(self) -> str | None:
        if self.section and self.section.semester:
            return self.section.semester.name
        return None
