from typing import Optional

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), unique=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    about: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    head_of_department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("department_heads.id", ondelete="SET NULL"), nullable=True
    )
    faculty_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("faculties.id", ondelete="SET NULL"), nullable=True
    )
    building: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    # Relationships
    # lazy="select" on these collections: eager loading them turned every
    # Department load into a cascade through the whole course/professor graph.
    # Code that needs them eager-loads explicitly (selectinload).
    courses = relationship("Course", back_populates="department", lazy="select")
    students = relationship("Student", back_populates="department", lazy="select")
    degree_plans = relationship(
        "DegreePlan", back_populates="department", lazy="select"
    )
    professors = relationship(
        "Professor", back_populates="department", lazy="select"
    )
    head = relationship(
        "DepartmentHead",
        back_populates="headed_department",
        foreign_keys=[head_of_department_id],
        lazy="joined"
    )
    faculty = relationship("Faculty", back_populates="departments", lazy="joined")
