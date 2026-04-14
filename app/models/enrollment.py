from datetime import datetime
from typing import Optional

from sqlalchemy import ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class StudentEnrollment(Base):
    __tablename__ = "student_enrollments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE")
    )
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    semester: Mapped[str] = mapped_column(String(50))  # e.g. "Fall 2025"
    grade: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default="enrolled"
    )  # enrolled | completed | withdrawn | failed
    enrolled_at: Mapped[datetime] = mapped_column(server_default=func.now())

    student = relationship("Student", back_populates="enrollments")
    course = relationship("Course", lazy="joined")
