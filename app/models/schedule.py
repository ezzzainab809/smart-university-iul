from datetime import time
from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Schedule(Base):
    __tablename__ = "schedules"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    semester: Mapped[str] = mapped_column(String(50))
    instructor_name: Mapped[Optional[str]] = mapped_column(
        String(200), nullable=True
    )
    day_of_week: Mapped[str] = mapped_column(String(20))  # Monday, Tuesday, etc.
    start_time: Mapped[time] = mapped_column()
    end_time: Mapped[time] = mapped_column()
    room: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    building: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    course = relationship("Course", lazy="joined")
