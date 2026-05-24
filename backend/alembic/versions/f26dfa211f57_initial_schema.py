"""initial schema

Revision ID: f26dfa211f57
Revises:
Create Date: 2026-05-24 20:10:56.166084

Single authoritative initial migration generated from the current models. It
supersedes the old feb8e2bd526a / add_faculty_roles / unify_faculty_members
chain (which had drifted far behind the models and never actually applied its
enum conversions). A fresh ``alembic upgrade head`` now produces a schema that
matches ``Base.metadata`` exactly.

Table creation order is topologically sorted by FK dependency. The one cycle —
``departments.head_of_department_id`` ↔ ``department_heads.department_id`` — is
broken by creating ``department_heads`` first and adding the departments→head FK
afterwards with ``op.create_foreign_key``.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import pgvector.sqlalchemy
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'f26dfa211f57'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# PostgreSQL ENUM types. Created explicitly in upgrade() with checkfirst so the
# migration is idempotent across downgrade→upgrade cycles. ``create_type=False``
# stops create_table from trying to (re)create them — important for ``userrole``,
# which is only ever used inside an ARRAY column (SQLAlchemy never auto-creates
# enums nested in ARRAY, so it must be created here).
professortitle = postgresql.ENUM('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Adjunct Professor', name='professortitle', create_type=False)
academicstatus = postgresql.ENUM('active', 'on_leave', 'suspended', 'graduated', 'withdrawn', name='academicstatus', create_type=False)
gender = postgresql.ENUM('male', 'female', name='gender', create_type=False)
examtype = postgresql.ENUM('midterm', 'final', 'quiz', 'practical', name='examtype', create_type=False)
dayofweek = postgresql.ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', name='dayofweek', create_type=False)
grade = postgresql.ENUM('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F', 'I', 'W', name='grade', create_type=False)
enrollmentstatus = postgresql.ENUM('enrolled', 'completed', 'withdrawn', 'failed', 'in_progress', name='enrollmentstatus', create_type=False)
userrole = postgresql.ENUM('student', 'professor', 'department_head', 'dean', 'admin', name='userrole', create_type=False)

_ALL_ENUMS = (professortitle, academicstatus, gender, examtype, dayofweek, grade, enrollmentstatus, userrole)


def upgrade() -> None:
    bind = op.get_bind()
    # pgvector extension must exist before the rag_embeddings VECTOR column.
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    # Create all enum types up front (idempotent).
    for _enum in _ALL_ENUMS:
        _enum.create(bind, checkfirst=True)

    # ── Independent tables (no FK dependencies) ───────────────────────────────
    op.create_table('campus_locations',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=200), nullable=False),
    sa.Column('building', sa.String(length=200), nullable=True),
    sa.Column('floor', sa.String(length=20), nullable=True),
    sa.Column('room_number', sa.String(length=50), nullable=True),
    sa.Column('location_type', sa.String(length=50), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('directions_text', sa.Text(), nullable=True),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_campus_locations'))
    )
    op.create_table('faqs',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('question', sa.Text(), nullable=False),
    sa.Column('answer', sa.Text(), nullable=False),
    sa.Column('category', sa.String(length=100), nullable=False),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_faqs'))
    )
    op.create_table('faculties',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('code', sa.String(length=20), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('established_year', sa.Integer(), nullable=True),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_faculties')),
    sa.UniqueConstraint('code', name=op.f('uq_faculties_code'))
    )
    op.create_table('users',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('email', sa.String(length=255), nullable=False),
    sa.Column('hashed_password', sa.String(length=255), nullable=False),
    sa.Column('is_admin', sa.Boolean(), server_default='false', nullable=False),
    sa.Column('rfid_tag', sa.String(length=100), nullable=True),
    sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_users'))
    )
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)
    op.create_index(op.f('ix_users_rfid_tag'), 'users', ['rfid_tag'], unique=True)

    # ── Depends on faculties (head FK added later to break the cycle) ──────────
    op.create_table('departments',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=200), nullable=False),
    sa.Column('code', sa.String(length=20), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('about', sa.Text(), nullable=True),
    sa.Column('head_of_department_id', sa.Integer(), nullable=True),
    sa.Column('faculty_id', sa.Integer(), nullable=True),
    sa.Column('building', sa.String(length=200), nullable=True),
    sa.Column('contact_email', sa.String(length=255), nullable=True),
    sa.Column('contact_phone', sa.String(length=50), nullable=True),
    sa.ForeignKeyConstraint(['faculty_id'], ['faculties.id'], name=op.f('fk_departments_faculty_id_faculties'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_departments')),
    sa.UniqueConstraint('code', name=op.f('uq_departments_code')),
    sa.UniqueConstraint('name', name=op.f('uq_departments_name'))
    )

    # ── Depends on users ──────────────────────────────────────────────────────
    op.create_table('faculty_members',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('employee_id', sa.String(length=50), nullable=False),
    sa.Column('first_name', sa.String(length=100), nullable=False),
    sa.Column('last_name', sa.String(length=100), nullable=False),
    sa.Column('office_location', sa.String(length=200), nullable=True),
    sa.Column('office_hours', sa.Text(), nullable=True),
    sa.Column('phone_number', sa.String(length=50), nullable=True),
    sa.Column('contact_email', sa.String(length=255), nullable=True),
    sa.Column('bio', sa.Text(), nullable=True),
    sa.Column('hire_date', sa.Date(), nullable=True),
    sa.Column('is_active', sa.Boolean(), server_default='true', nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_faculty_members_user_id_users'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_faculty_members')),
    sa.UniqueConstraint('employee_id', name=op.f('uq_faculty_members_employee_id')),
    sa.UniqueConstraint('user_id', name=op.f('uq_faculty_members_user_id'))
    )
    op.create_table('conversation_logs',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('session_id', sa.String(length=50), nullable=False),
    sa.Column('role', sa.String(length=20), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_conversation_logs_user_id_users'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_conversation_logs'))
    )
    op.create_index(op.f('ix_conversation_logs_session_id'), 'conversation_logs', ['session_id'], unique=False)
    op.create_index('ix_conversation_user_session', 'conversation_logs', ['user_id', 'session_id', 'created_at'], unique=False)

    # ── Depends on departments / faculties ────────────────────────────────────
    op.create_table('degree_plans',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=200), nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=False),
    sa.Column('total_credits_required', sa.Integer(), nullable=False),
    sa.Column('total_semesters', sa.Integer(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_degree_plans_department_id_departments'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_degree_plans'))
    )
    op.create_table('rag_embeddings',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('embedding', pgvector.sqlalchemy.vector.VECTOR(dim=1536), nullable=True),
    sa.Column('source_document', sa.String(length=500), nullable=False),
    sa.Column('chunk_index', sa.Integer(), nullable=False),
    sa.Column('metadata', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.Column('target_roles', postgresql.ARRAY(userrole), server_default='{}', nullable=False),
    sa.Column('faculty_id', sa.Integer(), nullable=True),
    sa.Column('department_id', sa.Integer(), nullable=True),
    sa.Column('target_year', sa.Integer(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_rag_embeddings_department_id_departments'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['faculty_id'], ['faculties.id'], name=op.f('fk_rag_embeddings_faculty_id_faculties'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_rag_embeddings'))
    )
    op.create_index('ix_rag_embeddings_hnsw', 'rag_embeddings', ['embedding'], unique=False, postgresql_using='hnsw', postgresql_with={'m': 16, 'ef_construction': 64}, postgresql_ops={'embedding': 'vector_cosine_ops'})
    op.create_index(op.f('ix_rag_embeddings_source_document'), 'rag_embeddings', ['source_document'], unique=False)
    op.create_table('tuition_fees',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=False),
    sa.Column('academic_year', sa.String(length=20), nullable=False),
    sa.Column('per_credit_fee', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('registration_fee', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_tuition_fees_department_id_departments'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_tuition_fees'))
    )

    # ── Role tables (depend on faculty_members + departments/faculties) ───────
    op.create_table('department_heads',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('faculty_member_id', sa.Integer(), nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=False),
    sa.Column('title', sa.String(length=50), nullable=False),
    sa.Column('appointment_date', sa.Date(), nullable=False),
    sa.Column('term_start', sa.Date(), nullable=False),
    sa.Column('term_end', sa.Date(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_department_heads_department_id_departments')),
    sa.ForeignKeyConstraint(['faculty_member_id'], ['faculty_members.id'], name=op.f('fk_department_heads_faculty_member_id_faculty_members'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_department_heads')),
    sa.UniqueConstraint('faculty_member_id', name=op.f('uq_department_heads_faculty_member_id'))
    )
    # Now that department_heads exists, close the departments↔department_heads cycle.
    op.create_foreign_key(op.f('fk_departments_head_of_department_id_department_heads'), 'departments', 'department_heads', ['head_of_department_id'], ['id'], ondelete='SET NULL')

    op.create_table('deans',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('faculty_member_id', sa.Integer(), nullable=False),
    sa.Column('faculty_id', sa.Integer(), nullable=False),
    sa.Column('title', sa.String(length=50), nullable=False),
    sa.Column('appointment_date', sa.Date(), nullable=False),
    sa.Column('term_start', sa.Date(), nullable=False),
    sa.Column('term_end', sa.Date(), nullable=True),
    sa.ForeignKeyConstraint(['faculty_id'], ['faculties.id'], name=op.f('fk_deans_faculty_id_faculties')),
    sa.ForeignKeyConstraint(['faculty_member_id'], ['faculty_members.id'], name=op.f('fk_deans_faculty_member_id_faculty_members'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_deans')),
    sa.UniqueConstraint('faculty_member_id', name=op.f('uq_deans_faculty_member_id'))
    )
    op.create_table('professors',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('faculty_member_id', sa.Integer(), nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=False),
    sa.Column('title', professortitle, nullable=False),
    sa.Column('specialization', sa.String(length=200), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_professors_department_id_departments')),
    sa.ForeignKeyConstraint(['faculty_member_id'], ['faculty_members.id'], name=op.f('fk_professors_faculty_member_id_faculty_members'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_professors')),
    sa.UniqueConstraint('faculty_member_id', name=op.f('uq_professors_faculty_member_id'))
    )

    # ── Depends on degree_plans / departments / users ─────────────────────────
    op.create_table('students',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('student_number', sa.String(length=50), nullable=False),
    sa.Column('first_name', sa.String(length=100), nullable=False),
    sa.Column('last_name', sa.String(length=100), nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=True),
    sa.Column('degree_plan_id', sa.Integer(), nullable=True),
    sa.Column('enrollment_year', sa.Integer(), nullable=False),
    sa.Column('academic_status', academicstatus, server_default='active', nullable=False),
    sa.Column('phone_number', sa.String(length=50), nullable=True),
    sa.Column('date_of_birth', sa.Date(), nullable=True),
    sa.Column('expected_graduation_year', sa.Integer(), nullable=True),
    sa.Column('gender', gender, nullable=True),
    sa.ForeignKeyConstraint(['degree_plan_id'], ['degree_plans.id'], name=op.f('fk_students_degree_plan_id_degree_plans'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_students_department_id_departments'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_students_user_id_users'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_students')),
    sa.UniqueConstraint('user_id', name=op.f('uq_students_user_id'))
    )
    op.create_index(op.f('ix_students_student_number'), 'students', ['student_number'], unique=True)

    # ── Depends on departments / professors ───────────────────────────────────
    op.create_table('courses',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('code', sa.String(length=20), nullable=False),
    sa.Column('name', sa.String(length=200), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('credits', sa.Integer(), nullable=False),
    sa.Column('department_id', sa.Integer(), nullable=False),
    sa.Column('instructor_id', sa.Integer(), nullable=True),
    sa.Column('semester_offered', sa.String(length=50), nullable=True),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_courses_department_id_departments'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['instructor_id'], ['professors.id'], name=op.f('fk_courses_instructor_id_professors'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_courses'))
    )
    op.create_index(op.f('ix_courses_code'), 'courses', ['code'], unique=True)

    # ── Leaf tables (depend on students / courses / etc.) ─────────────────────
    op.create_table('financial_records',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('student_id', sa.Integer(), nullable=False),
    sa.Column('semester', sa.String(length=50), nullable=False),
    sa.Column('total_amount', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('paid_amount', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('due_date', sa.Date(), nullable=True),
    sa.Column('status', sa.String(length=20), nullable=False),
    sa.Column('payment_date', sa.DateTime(), nullable=True),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['student_id'], ['students.id'], name=op.f('fk_financial_records_student_id_students'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_financial_records'))
    )
    op.create_table('announcements',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('title', sa.String(length=300), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('target_roles', postgresql.ARRAY(userrole), server_default='{}', nullable=False),
    sa.Column('faculty_id', sa.Integer(), nullable=True),
    sa.Column('department_id', sa.Integer(), nullable=True),
    sa.Column('course_id', sa.Integer(), nullable=True),
    sa.Column('target_year', sa.Integer(), nullable=True),
    sa.Column('created_by_user_id', sa.Integer(), nullable=True),
    sa.Column('priority', sa.String(length=20), server_default='normal', nullable=False),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.Column('expires_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_announcements_course_id_courses'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['created_by_user_id'], ['users.id'], name=op.f('fk_announcements_created_by_user_id_users'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_announcements_department_id_departments'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['faculty_id'], ['faculties.id'], name=op.f('fk_announcements_faculty_id_faculties'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_announcements'))
    )
    op.create_table('degree_plan_courses',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('degree_plan_id', sa.Integer(), nullable=False),
    sa.Column('course_id', sa.Integer(), nullable=False),
    sa.Column('semester_number', sa.Integer(), nullable=True),
    sa.Column('is_elective', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_degree_plan_courses_course_id_courses'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['degree_plan_id'], ['degree_plans.id'], name=op.f('fk_degree_plan_courses_degree_plan_id_degree_plans'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_degree_plan_courses'))
    )
    op.create_table('exams',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('course_id', sa.Integer(), nullable=False),
    sa.Column('semester', sa.String(length=50), nullable=False),
    sa.Column('exam_type', examtype, nullable=False),
    sa.Column('exam_date', sa.Date(), nullable=False),
    sa.Column('start_time', sa.Time(), nullable=False),
    sa.Column('end_time', sa.Time(), nullable=False),
    sa.Column('location', sa.String(length=200), nullable=True),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_exams_course_id_courses'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_exams'))
    )
    op.create_table('prerequisites',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('course_id', sa.Integer(), nullable=False),
    sa.Column('prerequisite_course_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_prerequisites_course_id_courses'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['prerequisite_course_id'], ['courses.id'], name=op.f('fk_prerequisites_prerequisite_course_id_courses'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_prerequisites'))
    )
    op.create_table('schedules',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('course_id', sa.Integer(), nullable=False),
    sa.Column('semester', sa.String(length=50), nullable=False),
    sa.Column('instructor_name', sa.String(length=200), nullable=True),
    sa.Column('day_of_week', dayofweek, nullable=False),
    sa.Column('start_time', sa.Time(), nullable=False),
    sa.Column('end_time', sa.Time(), nullable=False),
    sa.Column('room', sa.String(length=50), nullable=True),
    sa.Column('building', sa.String(length=200), nullable=True),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_schedules_course_id_courses'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_schedules'))
    )
    op.create_table('student_enrollments',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('student_id', sa.Integer(), nullable=False),
    sa.Column('course_id', sa.Integer(), nullable=False),
    sa.Column('semester', sa.String(length=50), nullable=False),
    sa.Column('grade', grade, nullable=True),
    sa.Column('status', enrollmentstatus, nullable=False),
    sa.Column('enrolled_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.Column('partial_grade', sa.Numeric(precision=4, scale=2), nullable=True),
    sa.Column('final_grade', sa.Numeric(precision=4, scale=2), nullable=True),
    sa.Column('total_grade', sa.Numeric(precision=5, scale=2), sa.Computed('CASE WHEN partial_grade IS NULL OR final_grade IS NULL THEN NULL ELSE partial_grade + final_grade END', persisted=True), nullable=True),
    sa.ForeignKeyConstraint(['course_id'], ['courses.id'], name=op.f('fk_student_enrollments_course_id_courses'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['student_id'], ['students.id'], name=op.f('fk_student_enrollments_student_id_students'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_student_enrollments'))
    )


def downgrade() -> None:
    bind = op.get_bind()
    # Break the cycle first so department_heads can be dropped.
    op.drop_constraint(op.f('fk_departments_head_of_department_id_department_heads'), 'departments', type_='foreignkey')

    op.drop_table('student_enrollments')
    op.drop_table('schedules')
    op.drop_table('prerequisites')
    op.drop_table('exams')
    op.drop_table('degree_plan_courses')
    op.drop_table('announcements')
    op.drop_table('financial_records')
    op.drop_index(op.f('ix_courses_code'), table_name='courses')
    op.drop_table('courses')
    op.drop_index(op.f('ix_students_student_number'), table_name='students')
    op.drop_table('students')
    op.drop_table('professors')
    op.drop_table('deans')
    op.drop_table('department_heads')
    op.drop_table('tuition_fees')
    op.drop_index(op.f('ix_rag_embeddings_source_document'), table_name='rag_embeddings')
    op.drop_index('ix_rag_embeddings_hnsw', table_name='rag_embeddings', postgresql_using='hnsw', postgresql_with={'m': 16, 'ef_construction': 64}, postgresql_ops={'embedding': 'vector_cosine_ops'})
    op.drop_table('rag_embeddings')
    op.drop_index('ix_conversation_user_session', table_name='conversation_logs')
    op.drop_index(op.f('ix_conversation_logs_session_id'), table_name='conversation_logs')
    op.drop_table('conversation_logs')
    op.drop_table('faculty_members')
    op.drop_table('degree_plans')
    op.drop_table('departments')
    op.drop_index(op.f('ix_users_rfid_tag'), table_name='users')
    op.drop_index(op.f('ix_users_email'), table_name='users')
    op.drop_table('users')
    op.drop_table('faqs')
    op.drop_table('faculties')
    op.drop_table('campus_locations')

    # Drop enum types after the tables that use them are gone.
    for _enum in _ALL_ENUMS:
        _enum.drop(bind, checkfirst=True)
