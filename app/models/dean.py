"""Dean model."""

from datetime import date
from typing import Optional

from sqlalchemy import Date, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Dean(Base):
    """Represents a dean of a faculty in the university."""

    __tablename__ = "deans"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    faculty_id: Mapped[int] = mapped_column(ForeignKey("faculties.id"))
    title: Mapped[str] = mapped_column(String(50))  # e.g., "Dean", "Associate Dean"
    appointment_date: Mapped[date] = mapped_column(Date)
    term_start: Mapped[date] = mapped_column(Date)
    term_end: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Relationships
    user = relationship("User", back_populates="dean_profile", lazy="joined")
    faculty = relationship("Faculty", back_populates="deans", lazy="selectin")

    def __repr__(self) -> str:
        return f"<Dean(id={self.id}, name={self.first_name} {self.last_name}, employee_id={self.employee_id!r})>"
