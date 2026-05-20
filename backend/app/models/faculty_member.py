"""Faculty member model — shared "Dr." record for professors, deans, department heads."""

from datetime import date
from typing import Optional

from sqlalchemy import Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class FacultyMember(Base):
    """Common identity record for any university staff member who can hold one or
    more academic roles (professor, dean, department head). Personal info lives
    here once; the role tables hang off this row and only carry role-specific
    fields."""

    __tablename__ = "faculty_members"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    employee_id: Mapped[str] = mapped_column(String(50), unique=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    office_location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    office_hours: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    phone_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    hire_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(default=True, server_default="true")

    # Relationships
    user = relationship("User", back_populates="faculty_member", lazy="joined")
    professor_profile = relationship(
        "Professor", back_populates="faculty_member", lazy="selectin", uselist=False
    )
    dean_profile = relationship(
        "Dean", back_populates="faculty_member", lazy="selectin", uselist=False
    )
    department_head_profile = relationship(
        "DepartmentHead",
        back_populates="faculty_member",
        lazy="selectin",
        uselist=False,
    )

    def __repr__(self) -> str:
        return (
            f"<FacultyMember(id={self.id}, name={self.first_name} {self.last_name}, "
            f"employee_id={self.employee_id!r})>"
        )
