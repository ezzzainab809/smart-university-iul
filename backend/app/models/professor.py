"""Professor model."""

from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import ProfessorTitle, ProfessorTitleEnum


class Professor(Base):
    """Represents a professor/instructor in the university.

    Personal info (name, employee_id, office, phone, bio, hire_date, etc.) lives
    on :class:`FacultyMember`. This table only carries professor-specific fields.
    The hybrid properties below proxy reads of the shared fields so existing
    callsites like ``professor.first_name`` continue to work.
    """

    __tablename__ = "professors"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    faculty_member_id: Mapped[int] = mapped_column(
        ForeignKey("faculty_members.id", ondelete="CASCADE"), unique=True
    )
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    title: Mapped[ProfessorTitle] = mapped_column(
        ProfessorTitleEnum, default=ProfessorTitle.LECTURER
    )
    specialization: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    # Relationships
    faculty_member = relationship(
        "FacultyMember", back_populates="professor_profile", lazy="joined"
    )
    department = relationship("Department", back_populates="professors", lazy="selectin")
    # `courses_teaching` is NOT eagerly loaded — for an N-course professor it
    # pulled in N courses, each carrying its own department/instructor graph,
    # exploding into dozens of queries per profile fetch. Callers that need it
    # must opt in with selectinload(Professor.courses_teaching).
    courses_teaching = relationship(
        "Course", back_populates="instructor", lazy="select"
    )

    # ── Hybrid proxies onto FacultyMember (read-only convenience) ─────────────
    # These keep existing code that does ``professor.first_name`` etc. working.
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

    @hybrid_property
    def hire_date(self):
        return self.faculty_member.hire_date if self.faculty_member else None

    @hybrid_property
    def is_active(self) -> bool:
        return self.faculty_member.is_active if self.faculty_member else False

    def __repr__(self) -> str:
        name = (
            f"{self.faculty_member.first_name} {self.faculty_member.last_name}"
            if self.faculty_member
            else "?"
        )
        return f"<Professor(id={self.id}, name={name})>"
