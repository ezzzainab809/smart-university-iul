from datetime import date, datetime
from typing import Optional

from sqlalchemy import Boolean, Date, DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.enums import SemesterTypeEnum


class Semester(Base):
    __tablename__ = "semesters"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    type: Mapped[str] = mapped_column(SemesterTypeEnum)
    year: Mapped[int] = mapped_column()

    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)

    registration_opens_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    registration_closes_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    add_drop_closes_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    is_current: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")

    __table_args__ = (
        # Enforce at most one row with is_current=true via a partial unique index.
        Index(
            "uq_semesters_is_current",
            "is_current",
            unique=True,
            postgresql_where="is_current = true",
        ),
    )
