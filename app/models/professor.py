"""Professor model."""

from datetime import date
from typing import Optional

from sqlalchemy import Date, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import ProfessorTitle, ProfessorTitleEnum


class Professor(Base):
    """Represents a professor/instructor in the university."""

    __tablename__ = "professors"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    title: Mapped[ProfessorTitle] = mapped_column(
        ProfessorTitleEnum, default=ProfessorTitle.LECTURER
    )
    specialization: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    hire_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    office_location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    # Relationships
    user = relationship("User", back_populates="professor_profile", lazy="joined")
    department = relationship("Department", back_populates="professors", lazy="selectin")
    courses_teaching = relationship(
        "Course", back_populates="instructor", lazy="selectin"
    )

    def __repr__(self) -> str:
        return f"<Professor(id={self.id}, name={self.first_name} {self.last_name}, employee_id={self.employee_id!r})>"
