from datetime import date, datetime
from typing import Optional

from sqlalchemy import Date, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Attendance(Base):
    """One attendance record per (enrollment, session_date).
    Status is a free string — 'present' / 'absent' / 'late' / 'excused'."""
    __tablename__ = "attendance"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    enrollment_id: Mapped[int] = mapped_column(
        ForeignKey("student_enrollments.id", ondelete="CASCADE"), index=True,
    )
    session_date: Mapped[date] = mapped_column(Date, index=True)
    status: Mapped[str] = mapped_column(String(20), default="present")
    notes: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(server_default=func.now())
    recorded_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True,
    )

    enrollment = relationship("StudentEnrollment", lazy="joined")

    __table_args__ = (
        UniqueConstraint(
            "enrollment_id", "session_date",
            name="uq_attendance_enrollment_date",
        ),
    )
