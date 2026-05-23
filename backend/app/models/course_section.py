from typing import Optional

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class CourseSection(Base):
    __tablename__ = "course_sections"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), index=True
    )
    semester_id: Mapped[int] = mapped_column(
        ForeignKey("semesters.id", ondelete="CASCADE"), index=True
    )
    section_code: Mapped[str] = mapped_column(String(10))
    instructor_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("professors.id", ondelete="SET NULL"), nullable=True
    )
    capacity: Mapped[int] = mapped_column(default=40, server_default="40")
    enrolled_count: Mapped[int] = mapped_column(default=0, server_default="0")

    course = relationship("Course", lazy="joined")
    semester = relationship("Semester", lazy="joined")
    instructor = relationship("Professor", lazy="joined")

    __table_args__ = (
        UniqueConstraint(
            "course_id",
            "semester_id",
            "section_code",
            name="uq_course_sections_course_semester_code",
        ),
    )
