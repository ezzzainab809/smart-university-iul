"""unify faculty members + multi-role

Revision ID: unify_faculty_members
Revises: add_faculty_roles
Create Date: 2026-05-15 12:00:00.000000

Introduces the shared ``faculty_members`` table that holds the common "Dr."
fields (name, employee_id, office, phone, bio, hire_date). The ``professors``,
``deans`` and ``department_heads`` tables are slimmed down and now link to a
``faculty_member`` row instead of a ``user`` row, which is what lets a single
person hold multiple roles at once.

The ``users.role`` single-value column is replaced by ``users.is_admin``; the
rest of a user's roles are derived from which profile rows exist.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "unify_faculty_members"
down_revision: Union[str, None] = "add_faculty_roles"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


userrole_enum = postgresql.ENUM(
    "student", "professor", "department_head", "dean", "admin", name="userrole"
)
professortitle_enum = postgresql.ENUM(
    "Professor",
    "Associate Professor",
    "Assistant Professor",
    "Lecturer",
    "Adjunct Professor",
    name="professortitle",
)


def upgrade() -> None:
    bind = op.get_bind()

    # ── 1. Create faculty_members table ──────────────────────────────────────
    op.create_table(
        "faculty_members",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("employee_id", sa.String(length=50), nullable=False),
        sa.Column("first_name", sa.String(length=100), nullable=False),
        sa.Column("last_name", sa.String(length=100), nullable=False),
        sa.Column("office_location", sa.String(length=200), nullable=True),
        sa.Column("office_hours", sa.Text(), nullable=True),
        sa.Column("phone_number", sa.String(length=50), nullable=True),
        sa.Column("contact_email", sa.String(length=255), nullable=True),
        sa.Column("bio", sa.Text(), nullable=True),
        sa.Column("hire_date", sa.Date(), nullable=True),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_faculty_members_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_faculty_members")),
    )
    op.create_index(
        op.f("uq_faculty_members_user_id"),
        "faculty_members",
        ["user_id"],
        unique=True,
    )
    op.create_index(
        op.f("uq_faculty_members_employee_id"),
        "faculty_members",
        ["employee_id"],
        unique=True,
    )

    # ── 2. Backfill faculty_members from existing role tables ────────────────
    # Order of preference for shared columns where the same user appears in
    # multiple role tables: professors > deans > department_heads.
    op.execute(
        """
        INSERT INTO faculty_members (
            user_id, employee_id, first_name, last_name,
            office_location, office_hours, phone_number, contact_email, bio,
            hire_date, is_active
        )
        SELECT DISTINCT ON (user_id)
            user_id, employee_id, first_name, last_name,
            office_location, office_hours, phone_number, contact_email, bio,
            hire_date, is_active
        FROM (
            SELECT
                user_id, employee_id, first_name, last_name,
                office_location, office_hours, phone_number, contact_email, bio,
                hire_date, is_active, 1 AS pri
            FROM professors
            UNION ALL
            SELECT
                user_id, employee_id, first_name, last_name,
                office_location, office_hours, phone_number, contact_email, bio,
                NULL::date AS hire_date, TRUE AS is_active, 2 AS pri
            FROM deans
            UNION ALL
            SELECT
                user_id, employee_id, first_name, last_name,
                NULL::varchar AS office_location, NULL::text AS office_hours,
                NULL::varchar AS phone_number, NULL::varchar AS contact_email,
                NULL::text AS bio,
                NULL::date AS hire_date, TRUE AS is_active, 3 AS pri
            FROM department_heads
        ) AS combined
        ORDER BY user_id, pri;
        """
    )

    # ── 3. Add faculty_member_id columns (nullable for now) ──────────────────
    op.add_column(
        "professors",
        sa.Column("faculty_member_id", sa.Integer(), nullable=True),
    )
    op.add_column(
        "deans",
        sa.Column("faculty_member_id", sa.Integer(), nullable=True),
    )
    op.add_column(
        "department_heads",
        sa.Column("faculty_member_id", sa.Integer(), nullable=True),
    )

    # ── 4. Link role rows to their faculty_member ────────────────────────────
    op.execute(
        """
        UPDATE professors p SET faculty_member_id = fm.id
        FROM faculty_members fm WHERE fm.user_id = p.user_id;
        """
    )
    op.execute(
        """
        UPDATE deans d SET faculty_member_id = fm.id
        FROM faculty_members fm WHERE fm.user_id = d.user_id;
        """
    )
    op.execute(
        """
        UPDATE department_heads dh SET faculty_member_id = fm.id
        FROM faculty_members fm WHERE fm.user_id = dh.user_id;
        """
    )

    # ── 5. Make faculty_member_id required, unique, and FK to faculty_members ─
    for role_table in ("professors", "deans", "department_heads"):
        op.alter_column(
            role_table, "faculty_member_id", existing_type=sa.Integer(), nullable=False
        )
        op.create_foreign_key(
            op.f(f"fk_{role_table}_faculty_member_id_faculty_members"),
            role_table,
            "faculty_members",
            ["faculty_member_id"],
            ["id"],
            ondelete="CASCADE",
        )
        op.create_index(
            op.f(f"uq_{role_table}_faculty_member_id"),
            role_table,
            ["faculty_member_id"],
            unique=True,
        )

    # ── 6. Drop old duplicated columns from role tables ──────────────────────
    # The user_id and employee_id unique indexes/constraints, plus their FKs,
    # were created by the previous migration; drop them before the columns.
    op.drop_index(op.f("uq_professors_user_id"), table_name="professors")
    op.drop_index(op.f("uq_professors_employee_id"), table_name="professors")
    op.drop_constraint(
        op.f("fk_professors_user_id_users"), "professors", type_="foreignkey"
    )
    op.drop_index(op.f("uq_deans_user_id"), table_name="deans")
    op.drop_index(op.f("uq_deans_employee_id"), table_name="deans")
    op.drop_constraint(op.f("fk_deans_user_id_users"), "deans", type_="foreignkey")
    op.drop_index(op.f("uq_department_heads_user_id"), table_name="department_heads")
    op.drop_index(op.f("uq_department_heads_employee_id"), table_name="department_heads")
    op.drop_constraint(
        op.f("fk_department_heads_user_id_users"),
        "department_heads",
        type_="foreignkey",
    )

    professor_shared_cols = [
        "user_id",
        "employee_id",
        "first_name",
        "last_name",
        "office_location",
        "office_hours",
        "phone_number",
        "contact_email",
        "bio",
        "hire_date",
        "is_active",
    ]
    dean_shared_cols = [
        "user_id",
        "employee_id",
        "first_name",
        "last_name",
        "office_location",
        "office_hours",
        "phone_number",
        "contact_email",
        "bio",
    ]
    dept_head_shared_cols = [
        "user_id",
        "employee_id",
        "first_name",
        "last_name",
    ]
    for col in professor_shared_cols:
        op.drop_column("professors", col)
    for col in dean_shared_cols:
        op.drop_column("deans", col)
    for col in dept_head_shared_cols:
        op.drop_column("department_heads", col)

    # ── 7. users.role  →  users.is_admin ─────────────────────────────────────
    op.add_column(
        "users",
        sa.Column(
            "is_admin",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.execute("UPDATE users SET is_admin = TRUE WHERE role = 'admin';")
    op.drop_column("users", "role")
    userrole_enum.drop(bind, checkfirst=True)


def downgrade() -> None:
    bind = op.get_bind()

    # ── Recreate users.role from is_admin + role-table membership ────────────
    userrole_enum.create(bind, checkfirst=True)
    op.add_column(
        "users",
        sa.Column(
            "role",
            sa.Enum(
                "student",
                "professor",
                "department_head",
                "dean",
                "admin",
                name="userrole",
            ),
            nullable=True,
            server_default="student",
        ),
    )
    # Pick a single role per user, preferring admin > dean > department_head > professor > student.
    op.execute(
        """
        UPDATE users u SET role = CASE
            WHEN u.is_admin THEN 'admin'
            WHEN EXISTS (
                SELECT 1 FROM faculty_members fm
                JOIN deans d ON d.faculty_member_id = fm.id
                WHERE fm.user_id = u.id
            ) THEN 'dean'
            WHEN EXISTS (
                SELECT 1 FROM faculty_members fm
                JOIN department_heads dh ON dh.faculty_member_id = fm.id
                WHERE fm.user_id = u.id
            ) THEN 'department_head'
            WHEN EXISTS (
                SELECT 1 FROM faculty_members fm
                JOIN professors p ON p.faculty_member_id = fm.id
                WHERE fm.user_id = u.id
            ) THEN 'professor'
            WHEN EXISTS (SELECT 1 FROM students s WHERE s.user_id = u.id) THEN 'student'
            ELSE 'student'
        END;
        """
    )
    op.alter_column("users", "role", nullable=False)
    op.drop_column("users", "is_admin")

    # ── Restore old columns on role tables ───────────────────────────────────
    op.add_column(
        "professors",
        sa.Column("user_id", sa.Integer(), nullable=True),
    )
    op.add_column(
        "professors",
        sa.Column("employee_id", sa.String(length=50), nullable=True),
    )
    op.add_column(
        "professors",
        sa.Column("first_name", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "professors",
        sa.Column("last_name", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "professors",
        sa.Column("office_location", sa.String(length=200), nullable=True),
    )
    op.add_column("professors", sa.Column("office_hours", sa.Text(), nullable=True))
    op.add_column(
        "professors",
        sa.Column("phone_number", sa.String(length=50), nullable=True),
    )
    op.add_column(
        "professors",
        sa.Column("contact_email", sa.String(length=255), nullable=True),
    )
    op.add_column("professors", sa.Column("bio", sa.Text(), nullable=True))
    op.add_column("professors", sa.Column("hire_date", sa.Date(), nullable=True))
    op.add_column(
        "professors",
        sa.Column(
            "is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")
        ),
    )

    for col in (
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("employee_id", sa.String(length=50), nullable=True),
        sa.Column("first_name", sa.String(length=100), nullable=True),
        sa.Column("last_name", sa.String(length=100), nullable=True),
        sa.Column("office_location", sa.String(length=200), nullable=True),
        sa.Column("office_hours", sa.Text(), nullable=True),
        sa.Column("phone_number", sa.String(length=50), nullable=True),
        sa.Column("contact_email", sa.String(length=255), nullable=True),
        sa.Column("bio", sa.Text(), nullable=True),
    ):
        op.add_column("deans", col)

    for col in (
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("employee_id", sa.String(length=50), nullable=True),
        sa.Column("first_name", sa.String(length=100), nullable=True),
        sa.Column("last_name", sa.String(length=100), nullable=True),
    ):
        op.add_column("department_heads", col)

    # ── Copy data back from faculty_members ──────────────────────────────────
    op.execute(
        """
        UPDATE professors p SET
            user_id = fm.user_id,
            employee_id = fm.employee_id,
            first_name = fm.first_name,
            last_name = fm.last_name,
            office_location = fm.office_location,
            office_hours = fm.office_hours,
            phone_number = fm.phone_number,
            contact_email = fm.contact_email,
            bio = fm.bio,
            hire_date = fm.hire_date,
            is_active = fm.is_active
        FROM faculty_members fm WHERE p.faculty_member_id = fm.id;
        """
    )
    op.execute(
        """
        UPDATE deans d SET
            user_id = fm.user_id,
            employee_id = fm.employee_id,
            first_name = fm.first_name,
            last_name = fm.last_name,
            office_location = fm.office_location,
            office_hours = fm.office_hours,
            phone_number = fm.phone_number,
            contact_email = fm.contact_email,
            bio = fm.bio
        FROM faculty_members fm WHERE d.faculty_member_id = fm.id;
        """
    )
    op.execute(
        """
        UPDATE department_heads dh SET
            user_id = fm.user_id,
            employee_id = fm.employee_id,
            first_name = fm.first_name,
            last_name = fm.last_name
        FROM faculty_members fm WHERE dh.faculty_member_id = fm.id;
        """
    )

    # ── Make restored columns non-null and recreate constraints/indexes ──────
    for role_table in ("professors", "deans", "department_heads"):
        op.alter_column(role_table, "user_id", nullable=False)
        op.alter_column(role_table, "employee_id", nullable=False)
        op.alter_column(role_table, "first_name", nullable=False)
        op.alter_column(role_table, "last_name", nullable=False)
        op.create_foreign_key(
            op.f(f"fk_{role_table}_user_id_users"),
            role_table,
            "users",
            ["user_id"],
            ["id"],
            ondelete="CASCADE",
        )
        op.create_index(
            op.f(f"uq_{role_table}_user_id"), role_table, ["user_id"], unique=True
        )
        op.create_index(
            op.f(f"uq_{role_table}_employee_id"),
            role_table,
            ["employee_id"],
            unique=True,
        )

    # ── Drop new faculty_member_id columns + FKs + indexes ───────────────────
    for role_table in ("professors", "deans", "department_heads"):
        op.drop_index(
            op.f(f"uq_{role_table}_faculty_member_id"), table_name=role_table
        )
        op.drop_constraint(
            op.f(f"fk_{role_table}_faculty_member_id_faculty_members"),
            role_table,
            type_="foreignkey",
        )
        op.drop_column(role_table, "faculty_member_id")

    # ── Drop faculty_members table ───────────────────────────────────────────
    op.drop_index(op.f("uq_faculty_members_employee_id"), table_name="faculty_members")
    op.drop_index(op.f("uq_faculty_members_user_id"), table_name="faculty_members")
    op.drop_table("faculty_members")
