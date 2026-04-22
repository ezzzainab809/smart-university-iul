from datetime import datetime
from typing import Optional

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import EnrollmentStatusEnum, GradeEnum, SemesterTypeEnum


class StudentEnrollment(Base):
    __tablename__ = "student_enrollments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE")
    )
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    semester: Mapped[str] = mapped_column(
        SemesterTypeEnum
    )  # Fall, Spring, Summer, Winter (year is handled separately if needed)
    grade: Mapped[Optional[str]] = mapped_column(
        GradeEnum, nullable=True
    )  # A+, A, A-, B+, etc.
    status: Mapped[str] = mapped_column(
        EnrollmentStatusEnum, default="enrolled"
    )  # enrolled | completed | withdrawn | failed | in_progress
    enrolled_at: Mapped[datetime] = mapped_column(server_default=func.now())

    student = relationship("Student", back_populates="enrollments")
    course = relationship("Course", lazy="joined")
