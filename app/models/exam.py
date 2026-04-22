from datetime import date, time
from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import ExamTypeEnum, SemesterTypeEnum


class Exam(Base):
    __tablename__ = "exams"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    semester: Mapped[str] = mapped_column(
        SemesterTypeEnum
    )  # Fall, Spring, Summer, Winter
    exam_type: Mapped[str] = mapped_column(
        ExamTypeEnum
    )  # midterm | final | quiz | practical
    exam_date: Mapped[date] = mapped_column()
    start_time: Mapped[time] = mapped_column()
    end_time: Mapped[time] = mapped_column()
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    course = relationship("Course", lazy="joined")
