from datetime import datetime
from typing import Optional

from sqlalchemy import String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import UserRoleEnum


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(
        UserRoleEnum, default="student"
    )  # student | professor | department_head | dean | admin
    rfid_tag: Mapped[Optional[str]] = mapped_column(
        String(100), unique=True, nullable=True, index=True
    )
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    student_profile = relationship(
        "Student", back_populates="user", lazy="select", uselist=False
    )
    professor_profile = relationship(
        "Professor", back_populates="user", lazy="select", uselist=False
    )
    department_head_profile = relationship(
        "DepartmentHead", back_populates="user", lazy="select", uselist=False
    )
    dean_profile = relationship(
        "Dean", back_populates="user", lazy="select", uselist=False
    )
