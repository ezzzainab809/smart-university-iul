"""Department Head model."""

from datetime import date
from typing import Optional

from sqlalchemy import Date, ForeignKey, String
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class DepartmentHead(Base):
    """Represents a department head in the university.

    Personal info lives on :class:`FacultyMember`. This table carries only
    department-head-specific fields. Hybrid properties below proxy the shared
    fields so ``dept_head.first_name`` etc. keep working.
    """

    __tablename__ = "department_heads"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    faculty_member_id: Mapped[int] = mapped_column(
        ForeignKey("faculty_members.id", ondelete="CASCADE"), unique=True
    )
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    title: Mapped[str] = mapped_column(String(50))  # e.g., "Department Head"
    appointment_date: Mapped[date] = mapped_column(Date)
    term_start: Mapped[date] = mapped_column(Date)
    term_end: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Relationships
    faculty_member = relationship(
        "FacultyMember", back_populates="department_head_profile", lazy="joined"
    )
    department = relationship(
        "Department", foreign_keys=[department_id], lazy="selectin"
    )
    headed_department = relationship(
        "Department",
        back_populates="head",
        foreign_keys="Department.head_of_department_id",
        lazy="joined",
    )

    # ── Hybrid proxies onto FacultyMember (read-only) ─────────────────────────
    @hybrid_property
    def user_id(self) -> Optional[int]:
        return self.faculty_member.user_id if self.faculty_member else None

    @hybrid_property
    def user(self):
        return self.faculty_member.user if self.faculty_member else None

    @hybrid_property
    def employee_id(self) -> Optional[str]:
        return self.faculty_member.employee_id if self.faculty_member else None

    @hybrid_property
    def first_name(self) -> Optional[str]:
        return self.faculty_member.first_name if self.faculty_member else None

    @hybrid_property
    def last_name(self) -> Optional[str]:
        return self.faculty_member.last_name if self.faculty_member else None

    @hybrid_property
    def office_location(self) -> Optional[str]:
        return self.faculty_member.office_location if self.faculty_member else None

    @hybrid_property
    def office_hours(self) -> Optional[str]:
        return self.faculty_member.office_hours if self.faculty_member else None

    @hybrid_property
    def phone_number(self) -> Optional[str]:
        return self.faculty_member.phone_number if self.faculty_member else None

    @hybrid_property
    def contact_email(self) -> Optional[str]:
        return self.faculty_member.contact_email if self.faculty_member else None

    @hybrid_property
    def bio(self) -> Optional[str]:
        return self.faculty_member.bio if self.faculty_member else None

    def __repr__(self) -> str:
        name = (
            f"{self.faculty_member.first_name} {self.faculty_member.last_name}"
            if self.faculty_member
            else "?"
        )
        return f"<DepartmentHead(id={self.id}, name={name})>"
