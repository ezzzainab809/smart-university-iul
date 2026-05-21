from datetime import datetime
from typing import Optional

from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import UserRole


class Announcement(Base):
    __tablename__ = "announcements"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(300))
    content: Mapped[str] = mapped_column(Text)

    # Targeting (NULL = no constraint on this axis).
    # ``values_callable`` forces SQLAlchemy to write the enum *values*
    # ("student") instead of the default Python member *names* ("STUDENT").
    target_roles: Mapped[list[str]] = mapped_column(
        ARRAY(
            SQLEnum(
                UserRole,
                name="userrole",
                create_type=False,
                values_callable=lambda enum_cls: [e.value for e in enum_cls],
            )
        ),
        nullable=False,
        server_default="{}",
    )
    faculty_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("faculties.id", ondelete="SET NULL"), nullable=True
    )
    department_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    course_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True
    )
    target_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Authorship / audit
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Lifecycle + presentation
    priority: Mapped[str] = mapped_column(
        String(20), default="normal", server_default="normal"
    )  # low | normal | high
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    expires_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    department = relationship("Department", lazy="joined")
    faculty = relationship("Faculty", lazy="joined")
    course = relationship("Course", lazy="joined")
    created_by = relationship("User", lazy="joined")
