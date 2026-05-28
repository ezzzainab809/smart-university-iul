"""add attendance_grade to student_enrollments + fold into total_grade

Revision ID: add_attendance_grade
Revises: add_attendance_table
Create Date: 2026-05-23 19:30:00.000000
"""
from typing import Sequence, Union

from alembic import op


revision: str = "add_attendance_grade"
down_revision: Union[str, None] = "add_attendance_table"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    # total_grade is a STORED generated column referencing partial+final.
    # To change its formula we drop it, add the new attendance_grade column,
    # then recreate total_grade referencing all three.
    op.execute("ALTER TABLE student_enrollments DROP COLUMN total_grade")
    op.execute("ALTER TABLE student_enrollments ADD COLUMN attendance_grade NUMERIC(4,2)")
    op.execute("""
        ALTER TABLE student_enrollments
        ADD COLUMN total_grade NUMERIC(5,2)
        GENERATED ALWAYS AS (
            CASE
                WHEN partial_grade IS NULL OR final_grade IS NULL THEN NULL
                ELSE partial_grade + COALESCE(attendance_grade, 0) + final_grade
            END
        ) STORED
    """)


def downgrade() -> None:
    op.execute("ALTER TABLE student_enrollments DROP COLUMN total_grade")
    op.execute("ALTER TABLE student_enrollments DROP COLUMN attendance_grade")
    op.execute("""
        ALTER TABLE student_enrollments
        ADD COLUMN total_grade NUMERIC(5,2)
        GENERATED ALWAYS AS (
            CASE
                WHEN partial_grade IS NULL OR final_grade IS NULL THEN NULL
                ELSE partial_grade + final_grade
            END
        ) STORED
    """)
