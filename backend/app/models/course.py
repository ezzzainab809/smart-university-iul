from typing import Optional

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    credits: Mapped[int] = mapped_column()
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE")
    )
    instructor_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("professors.id", ondelete="SET NULL"), nullable=True
    )
    semester_offered: Mapped[Optional[str]] = mapped_column(
        String(50), nullable=True
    )  # e.g. "Spring 2026"
    is_active: Mapped[bool] = mapped_column(default=True)

    # Relationships
    department = relationship("Department", back_populates="courses", lazy="joined")
    instructor = relationship(
        "Professor", back_populates="courses_teaching", lazy="joined"
    )
    # lazy="select": prerequisite_course is itself a Course, so eager loading
    # prerequisites recursed through the prerequisite chain. Eager-loaded
    # explicitly (selectinload) where the prerequisite list is actually used.
    prerequisites = relationship(
        "Prerequisite",
        foreign_keys="Prerequisite.course_id",
        back_populates="course",
        lazy="select",
    )


class Prerequisite(Base):
    __tablename__ = "prerequisites"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    prerequisite_course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )

    course = relationship(
        "Course", foreign_keys=[course_id], back_populates="prerequisites"
    )
    prerequisite_course = relationship("Course", foreign_keys=[prerequisite_course_id], lazy="joined")
