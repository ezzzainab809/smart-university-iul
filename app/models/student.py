from typing import Optional

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    student_number: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    degree_plan_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("degree_plans.id", ondelete="SET NULL"), nullable=True
    )
    enrollment_year: Mapped[int] = mapped_column()

    user = relationship("User", lazy="joined")
    department = relationship("Department", back_populates="students", lazy="joined")
    degree_plan = relationship("DegreePlan", lazy="joined")
    enrollments = relationship(
        "StudentEnrollment", back_populates="student", lazy="selectin"
    )
    financial_records = relationship(
        "FinancialRecord", back_populates="student", lazy="selectin"
    )
