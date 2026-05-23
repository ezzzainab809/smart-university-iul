from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import SemesterTypeEnum


class CourseOfferedSeason(Base):
    """Catalog row stating that a course is offered in a given season.

    A course can have multiple rows (e.g., "offered in both Fall and Spring").
    This is the recurring pattern; the actual semester-specific offering lives
    in :class:`CourseSection`.
    """

    __tablename__ = "course_offered_seasons"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), index=True
    )
    season: Mapped[str] = mapped_column(SemesterTypeEnum)

    course = relationship("Course", back_populates="offered_seasons")

    __table_args__ = (
        UniqueConstraint(
            "course_id", "season", name="uq_course_offered_seasons_course_season"
        ),
    )
