from datetime import datetime
from typing import Optional

from sqlalchemy import String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    is_admin: Mapped[bool] = mapped_column(default=False, server_default="false")
    rfid_tag: Mapped[Optional[str]] = mapped_column(
        String(100), unique=True, nullable=True, index=True
    )
    is_active: Mapped[bool] = mapped_column(default=True, server_default="true")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    student_profile = relationship(
        "Student", back_populates="user", lazy="select", uselist=False
    )
    faculty_member = relationship(
        "FacultyMember", back_populates="user", lazy="select", uselist=False
    )

    def get_roles(self) -> list[str]:
        """Return all roles this user currently holds. Order is stable so the
        first element can be used as a default ``active_role`` if the user has
        not chosen one explicitly."""
        roles: list[str] = []
        if self.is_admin:
            roles.append("admin")
        if self.student_profile is not None:
            roles.append("student")
        fm = self.faculty_member
        if fm is not None:
            if fm.professor_profile is not None:
                roles.append("professor")
            if fm.department_head_profile is not None:
                roles.append("department_head")
            if fm.dean_profile is not None:
                roles.append("dean")
        return roles
