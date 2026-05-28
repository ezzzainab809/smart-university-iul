from datetime import datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import Computed, ForeignKey, Numeric, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import EnrollmentStatusEnum, GradeEnum


class StudentEnrollment(Base):
    __tablename__ = "student_enrollments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE")
    )
    section_id: Mapped[int] = mapped_column(
        ForeignKey("course_sections.id", ondelete="RESTRICT"),
        index=True,
    )
    grade: Mapped[Optional[str]] = mapped_column(GradeEnum, nullable=True)
    status: Mapped[str] = mapped_column(EnrollmentStatusEnum, default="enrolled")
    enrolled_at: Mapped[datetime] = mapped_column(server_default=func.now())

    partial_grade: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), nullable=True)
    attendance_grade: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), nullable=True)
    final_grade: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 2), nullable=True)
    total_grade: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(5, 2),
        Computed(
            "CASE WHEN partial_grade IS NULL OR final_grade IS NULL "
            "THEN NULL ELSE partial_grade + COALESCE(attendance_grade, 0) + final_grade END",
            persisted=True,
        ),
        nullable=True,
    )

   

    student = relationship("Student", back_populates="enrollments")
    section = relationship("CourseSection", lazy="joined")

    # ── Backward-compat read-only proxies. The underlying columns were
    # dropped in Step 3c; these properties let existing code keep doing
    # enrollment.course_id / .course / .semester without rewrites. Query
    # filters must use enrollment.section_id (or join through section) —
    # Python properties don't translate to SQL.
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
