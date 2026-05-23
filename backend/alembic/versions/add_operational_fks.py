"""add section_id / semester_id FKs + degree_plan credit cap (additive)

Revision ID: add_operational_fks
Revises: add_course_offered_seasons
Create Date: 2026-05-22 15:00:00.000000

Step 3a of the registration feature. Adds the new FK columns alongside the
existing (course_id, semester string) columns and backfills them. Nothing is
dropped here — Step 3c will drop the old columns once code has been migrated.

Changes:
- student_enrollments.section_id (nullable, FK -> course_sections, RESTRICT)
- schedules.section_id            (nullable, FK -> course_sections, CASCADE)
- exams.section_id                (nullable, FK -> course_sections, CASCADE)
- financial_records.semester_id   (nullable, FK -> semesters,       RESTRICT)
- degree_plans.max_credits_per_semester (int, default 21)

Backfill rule: for each operational row, find the course_section whose
(course_id, semester_id) matches the row's existing (course_id, semester
string).
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "add_operational_fks"
down_revision: Union[str, None] = "add_course_offered_seasons"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    # ── 1. degree_plans.max_credits_per_semester ─────────────────────────────
    op.add_column(
        "degree_plans",
        sa.Column(
            "max_credits_per_semester",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("21"),
        ),
    )

    # ── 2. student_enrollments.section_id (RESTRICT on section delete) ───────
    op.add_column(
        "student_enrollments",
        sa.Column("section_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_student_enrollments_section_id_course_sections"),
        "student_enrollments",
        "course_sections",
        ["section_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index(
        op.f("ix_student_enrollments_section_id"),
        "student_enrollments",
        ["section_id"],
    )
    op.execute(
        """
        UPDATE student_enrollments se
        SET section_id = cs.id
        FROM course_sections cs
        JOIN semesters sm ON sm.id = cs.semester_id
        WHERE cs.course_id = se.course_id
          AND sm.name = se.semester;
        """
    )

    # ── 3. schedules.section_id (CASCADE on section delete) ──────────────────
    op.add_column(
        "schedules",
        sa.Column("section_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_schedules_section_id_course_sections"),
        "schedules",
        "course_sections",
        ["section_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        op.f("ix_schedules_section_id"),
        "schedules",
        ["section_id"],
    )
    op.execute(
        """
        UPDATE schedules s
        SET section_id = cs.id
        FROM course_sections cs
        JOIN semesters sm ON sm.id = cs.semester_id
        WHERE cs.course_id = s.course_id
          AND sm.name = s.semester;
        """
    )

    # ── 4. exams.section_id (CASCADE on section delete) ──────────────────────
    op.add_column(
        "exams",
        sa.Column("section_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_exams_section_id_course_sections"),
        "exams",
        "course_sections",
        ["section_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        op.f("ix_exams_section_id"),
        "exams",
        ["section_id"],
    )
    op.execute(
        """
        UPDATE exams e
        SET section_id = cs.id
        FROM course_sections cs
        JOIN semesters sm ON sm.id = cs.semester_id
        WHERE cs.course_id = e.course_id
          AND sm.name = e.semester;
        """
    )

    # ── 5. financial_records.semester_id (RESTRICT) ──────────────────────────
    op.add_column(
        "financial_records",
        sa.Column("semester_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        op.f("fk_financial_records_semester_id_semesters"),
        "financial_records",
        "semesters",
        ["semester_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index(
        op.f("ix_financial_records_semester_id"),
        "financial_records",
        ["semester_id"],
    )
    op.execute(
        """
        UPDATE financial_records fr
        SET semester_id = sm.id
        FROM semesters sm
        WHERE sm.name = fr.semester;
        """
    )


def downgrade() -> None:
    # Reverse the additions; no data loss because old columns remain.
    op.drop_index(
        op.f("ix_financial_records_semester_id"), table_name="financial_records"
    )
    op.drop_constraint(
        op.f("fk_financial_records_semester_id_semesters"),
        "financial_records",
        type_="foreignkey",
    )
    op.drop_column("financial_records", "semester_id")

    op.drop_index(op.f("ix_exams_section_id"), table_name="exams")
    op.drop_constraint(
        op.f("fk_exams_section_id_course_sections"), "exams", type_="foreignkey"
    )
    op.drop_column("exams", "section_id")

    op.drop_index(op.f("ix_schedules_section_id"), table_name="schedules")
    op.drop_constraint(
        op.f("fk_schedules_section_id_course_sections"),
        "schedules",
        type_="foreignkey",
    )
    op.drop_column("schedules", "section_id")

    op.drop_index(
        op.f("ix_student_enrollments_section_id"), table_name="student_enrollments"
    )
    op.drop_constraint(
        op.f("fk_student_enrollments_section_id_course_sections"),
        "student_enrollments",
        type_="foreignkey",
    )
    op.drop_column("student_enrollments", "section_id")

    op.drop_column("degree_plans", "max_credits_per_semester")
