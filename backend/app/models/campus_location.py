from typing import Optional

from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class CampusLocation(Base):
    __tablename__ = "campus_locations"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200))
    building: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    floor: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    room_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    location_type: Mapped[str] = mapped_column(
        String(50)
    )  # lab | library | office | cafeteria | lecture_hall | other
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    directions_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
