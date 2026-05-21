from datetime import datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import Computed, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import EnrollmentStatusEnum, GradeEnum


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
        String(50)
    )  # e.g. "Spring 2026"
    grade: Mapped[Optional[str]] = mapped_column(
        GradeEnum, nullable=True
    )  # A+, A, A-, B+, etc.
    status: Mapped[str] = mapped_column(
        EnrollmentStatusEnum, default="enrolled"
    )  # enrolled | completed | withdrawn | failed | in_progress
    enrolled_at: Mapped[datetime] = mapped_column(server_default=func.now())

    partial_grade: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), nullable=True)
    final_grade: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), nullable=True)
    total_grade: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(5, 2),
        Computed(
            "CASE WHEN partial_grade IS NULL OR final_grade IS NULL "
            "THEN NULL ELSE partial_grade + final_grade END",
            persisted=True,
        ),
        nullable=True,
    )

    student = relationship("Student", back_populates="enrollments")
    course = relationship("Course", lazy="joined")
