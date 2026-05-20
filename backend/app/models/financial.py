from datetime import date, datetime
from typing import Optional

from sqlalchemy import ForeignKey, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class TuitionFee(Base):
    __tablename__ = "tuition_fees"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    department_id: Mapped[int] = mapped_column(
        ForeignKey("departments.id", ondelete="CASCADE")
    )
    academic_year: Mapped[str] = mapped_column(String(20))  # e.g. "2025-2026"
    per_credit_fee: Mapped[float] = mapped_column(Numeric(10, 2))
    registration_fee: Mapped[float] = mapped_column(Numeric(10, 2), default=0)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    department = relationship("Department", lazy="joined")


class FinancialRecord(Base):
    __tablename__ = "financial_records"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE")
    )
    semester: Mapped[str] = mapped_column(String(50))
    total_amount: Mapped[float] = mapped_column(Numeric(10, 2))
    paid_amount: Mapped[float] = mapped_column(Numeric(10, 2), default=0)
    due_date: Mapped[Optional[date]] = mapped_column(nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default="pending"
    )  # paid | pending | overdue
    payment_date: Mapped[Optional[datetime]] = mapped_column(nullable=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    student = relationship("Student", back_populates="financial_records")
