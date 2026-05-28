"""Faculty model for organizing departments."""

from typing import Optional

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Faculty(Base):
    """Represents a faculty (e.g., Faculty of Engineering, Faculty of Sciences)."""

    __tablename__ = "faculties"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100))
    code: Mapped[str] = mapped_column(String(20), unique=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    established_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Relationships
    # Not eagerly loaded — Faculty is joined from Department.faculty, and
    # eager-loading departments/deans from there triggered a cascade across
    # every department and dean in the faculty. No callsite reads these via
    # the relationship; callers that need the list query directly.
    departments = relationship("Department", back_populates="faculty", lazy="select")
    deans = relationship("Dean", back_populates="faculty", lazy="select")

    def __repr__(self) -> str:
        return f"<Faculty(id={self.id}, name={self.name!r}, code={self.code!r})>"
