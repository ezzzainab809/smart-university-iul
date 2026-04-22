"""Department Head model."""

from datetime import date
from typing import Optional

from sqlalchemy import Date, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import ProfessorTitleEnum


class DepartmentHead(Base):
    """Represents a department head in the university."""

    __tablename__ = "department_heads"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    title: Mapped[str] = mapped_column(String(50))  # e.g., "Department Head"
    appointment_date: Mapped[date] = mapped_column(Date)
    term_start: Mapped[date] = mapped_column(Date)
    term_end: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Relationships
    user = relationship("User", back_populates="department_head_profile", lazy="joined")
    department = relationship("Department", foreign_keys=[department_id], lazy="selectin")
    headed_department = relationship("Department", back_populates="head", foreign_keys="Department.head_of_department_id", lazy="joined")

    def __repr__(self) -> str:
        return f"<DepartmentHead(id={self.id}, name={self.first_name} {self.last_name}, employee_id={self.employee_id!r})>"
