"""add attendance table

Revision ID: add_attendance_table
Revises: add_course_offered_seasons
Create Date: 2026-05-23 18:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "add_attendance_table"
down_revision: Union[str, None] = "semester_datetimes_tz_aware"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    op.create_table(
        "attendance",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("enrollment_id", sa.Integer(), nullable=False),
        sa.Column("session_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="present"),
        sa.Column("notes", sa.String(length=500), nullable=True),
        sa.Column("recorded_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("recorded_by_user_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(
            ["enrollment_id"], ["student_enrollments.id"],
            ondelete="CASCADE",
            name=op.f("fk_attendance_enrollment_id_student_enrollments"),
        ),
        sa.ForeignKeyConstraint(
            ["recorded_by_user_id"], ["users.id"],
            ondelete="SET NULL",
            name=op.f("fk_attendance_recorded_by_user_id_users"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_attendance")),
        sa.UniqueConstraint(
            "enrollment_id", "session_date",
            name="uq_attendance_enrollment_date",
        ),
    )
    op.create_index(op.f("ix_attendance_enrollment_id"), "attendance", ["enrollment_id"])
    op.create_index(op.f("ix_attendance_session_date"), "attendance", ["session_date"])


def downgrade() -> None:
    op.drop_index(op.f("ix_attendance_session_date"), table_name="attendance")
    op.drop_index(op.f("ix_attendance_enrollment_id"), table_name="attendance")
    op.drop_table("attendance")
