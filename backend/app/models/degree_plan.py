from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class DegreePlan(Base):
    __tablename__ = "degree_plans"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200))
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE")
    )
    total_credits_required: Mapped[int] = mapped_column()
    total_semesters: Mapped[Optional[int]] = mapped_column(nullable=True)
    max_credits_per_semester: Mapped[int] = mapped_column(
        default=21, server_default="21"
    )

    department = relationship(
        "Department", back_populates="degree_plans", lazy="joined"
    )
    # lazy="select": eager load cascaded into DegreePlanCourse -> Course graph.
    courses = relationship(
        "DegreePlanCourse", back_populates="degree_plan", lazy="select"
    )


class DegreePlanCourse(Base):
    __tablename__ = "degree_plan_courses"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    degree_plan_id: Mapped[int] = mapped_column(
        ForeignKey("degree_plans.id", ondelete="CASCADE")
    )
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE")
    )
    semester_number: Mapped[Optional[int]] = mapped_column(nullable=True)
    is_elective: Mapped[bool] = mapped_column(default=False)

    degree_plan = relationship("DegreePlan", back_populates="courses")
    course = relationship("Course", lazy="joined")
