"""add faculty roles and enums

Revision ID: add_faculty_roles
Revises: feb8e2bd526a
Create Date: 2026-04-20 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'add_faculty_roles'
down_revision: Union[str, None] = 'feb8e2bd526a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


# Define enum types (WITHOUT create_type=True - we'll create them explicitly)
semestertype_enum = postgresql.ENUM('Fall', 'Spring', 'Summer', 'Winter', name='semestertype')
enrollmentstatus_enum = postgresql.ENUM('enrolled', 'completed', 'withdrawn', 'failed', 'in_progress', name='enrollmentstatus')
examtype_enum = postgresql.ENUM('midterm', 'final', 'quiz', 'practical', name='examtype')
professortitle_enum = postgresql.ENUM('Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Adjunct Professor', name='professortitle')
grade_enum = postgresql.ENUM('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F', 'I', 'W', name='grade')
dayofweek_enum = postgresql.ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', name='dayofweek')
userrole_enum = postgresql.ENUM('student', 'professor', 'department_head', 'dean', 'admin', name='userrole')


def upgrade() -> None:
    # Create enum types explicitly first (with checkfirst)
    semestertype_enum.create(op.get_bind(), checkfirst=True)
    enrollmentstatus_enum.create(op.get_bind(), checkfirst=True)
    examtype_enum.create(op.get_bind(), checkfirst=True)
    professortitle_enum.create(op.get_bind(), checkfirst=True)
    grade_enum.create(op.get_bind(), checkfirst=True)
    dayofweek_enum.create(op.get_bind(), checkfirst=True)
    userrole_enum.create(op.get_bind(), checkfirst=True)

    # Create faculties table
    op.create_table('faculties',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('code', sa.String(length=20), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('established_year', sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_faculties'))
    )
    op.create_index(op.f('uq_faculties_code'), 'faculties', ['code'], unique=True)

    # Create professors table
    op.create_table('professors',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.String(length=50), nullable=False),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('department_id', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=100), nullable=False),  # Use String, will convert in batch operation
        sa.Column('specialization', sa.String(length=200), nullable=True),
        sa.Column('hire_date', sa.Date(), nullable=True),
        sa.Column('office_location', sa.String(length=200), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_professors_user_id_users'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_professors_department_id_departments')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_professors'))
    )
    op.create_index(op.f('uq_professors_user_id'), 'professors', ['user_id'], unique=True)
    op.create_index(op.f('uq_professors_employee_id'), 'professors', ['employee_id'], unique=True)

    # Convert title column to enum after table creation
    op.alter_column('professors', 'title',
                    existing_type=sa.String(length=100),
                    type=professortitle_enum,
                    nullable=False)

    # Create department_heads table
    op.create_table('department_heads',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.String(length=50), nullable=False),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('department_id', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=50), nullable=False),
        sa.Column('appointment_date', sa.Date(), nullable=False),
        sa.Column('term_start', sa.Date(), nullable=False),
        sa.Column('term_end', sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_department_heads_user_id_users'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['department_id'], ['departments.id'], name=op.f('fk_department_heads_department_id_departments')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_department_heads'))
    )
    op.create_index(op.f('uq_department_heads_user_id'), 'department_heads', ['user_id'], unique=True)
    op.create_index(op.f('uq_department_heads_employee_id'), 'department_heads', ['employee_id'], unique=True)

    # Create deans table
    op.create_table('deans',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.String(length=50), nullable=False),
        sa.Column('first_name', sa.String(length=100), nullable=False),
        sa.Column('last_name', sa.String(length=100), nullable=False),
        sa.Column('faculty_id', sa.Integer(), nullable=False),
        sa.Column('title', sa.String(length=50), nullable=False),
        sa.Column('appointment_date', sa.Date(), nullable=False),
        sa.Column('term_start', sa.Date(), nullable=False),
        sa.Column('term_end', sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name=op.f('fk_deans_user_id_users'), ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['faculty_id'], ['faculties.id'], name=op.f('fk_deans_faculty_id_faculties')),
        sa.PrimaryKeyConstraint('id', name=op.f('pk_deans'))
    )
    op.create_index(op.f('uq_deans_user_id'), 'deans', ['user_id'], unique=True)
    op.create_index(op.f('uq_deans_employee_id'), 'deans', ['employee_id'], unique=True)

    # Update departments table to add faculty_id and head_of_department_id FKs
    op.add_column('departments', sa.Column('faculty_id', sa.Integer(), nullable=True))
    op.add_column('departments', sa.Column('head_of_department_id', sa.Integer(), nullable=True))

    # Create foreign key constraints
    op.create_foreign_key('fk_departments_faculty_id_faculties', 'departments', 'faculties', ['faculty_id'], ['id'], ondelete='SET NULL')
    op.create_foreign_key('fk_departments_head_of_department_id_department_heads', 'departments', 'department_heads', ['head_of_department_id'], ['id'], ondelete='SET NULL')

    # Update courses table to add instructor_id FK
    op.add_column('courses', sa.Column('instructor_id', sa.Integer(), nullable=True))
    op.create_foreign_key('fk_courses_instructor_id_professors', 'courses', 'professors', ['instructor_id'], ['id'], ondelete='SET NULL')

    # Update courses table to use SemesterType enum for semester_offered
    op.alter_column('courses', 'semester_offered',
                    existing_type=sa.String(length=50),
                    type=semestertype_enum,
                    nullable=True)

    # Update student_enrollments table to use enums
    op.alter_column('student_enrollments', 'semester',
                    existing_type=sa.String(length=50),
                    type=semestertype_enum,
                    nullable=False)

    op.alter_column('student_enrollments', 'grade',
                    existing_type=sa.String(length=5),
                    type=grade_enum,
                    nullable=True)

    op.alter_column('student_enrollments', 'status',
                    existing_type=sa.String(length=20),
                    type=enrollmentstatus_enum,
                    existing_server_default='enrolled',
                    nullable=False)

    # Update exams table to use enums
    op.alter_column('exams', 'semester',
                    existing_type=sa.String(length=50),
                    type=semestertype_enum,
                    nullable=False)

    op.alter_column('exams', 'exam_type',
                    existing_type=sa.String(length=20),
                    type=examtype_enum,
                    nullable=False)

    # Update schedules table to use enums
    op.alter_column('schedules', 'semester',
                    existing_type=sa.String(length=50),
                    type=semestertype_enum,
                    nullable=False)

    op.alter_column('schedules', 'day_of_week',
                    existing_type=sa.String(length=20),
                    type=dayofweek_enum,
                    nullable=False)

    # Update users table to use UserRole enum
    op.alter_column('users', 'role',
                    existing_type=sa.String(length=20),
                    type=userrole_enum,
                    existing_server_default='student',
                    nullable=False)

    # Update announcements table to add faculty_id FK
    op.add_column('announcements', sa.Column('faculty_id', sa.Integer(), nullable=True))
    op.create_foreign_key('fk_announcements_faculty_id_faculties', 'announcements', 'faculties', ['faculty_id'], ['id'], ondelete='SET NULL')


def downgrade() -> None:
    # Reverse the changes in reverse order

    # Drop announcements faculty_id FK and column
    op.drop_constraint('fk_announcements_faculty_id_faculties', 'announcements', type_='foreignkey')
    op.drop_column('announcements', 'faculty_id')

    # Revert users.role to String
    op.alter_column('users', 'role',
                    existing_type=userrole_enum,
                    type=sa.String(length=20),
                    existing_server_default='student',
                    nullable=False)

    # Revert schedules enums
    op.alter_column('schedules', 'day_of_week',
                    existing_type=dayofweek_enum,
                    type=sa.String(length=20),
                    nullable=False)

    op.alter_column('schedules', 'semester',
                    existing_type=semestertype_enum,
                    type=sa.String(length=50),
                    nullable=False)

    # Revert exams enums
    op.alter_column('exams', 'exam_type',
                    existing_type=examtype_enum,
                    type=sa.String(length=20),
                    nullable=False)

    op.alter_column('exams', 'semester',
                    existing_type=semestertype_enum,
                    type=sa.String(length=50),
                    nullable=False)

    # Revert student_enrollments enums
    op.alter_column('student_enrollments', 'status',
                    existing_type=enrollmentstatus_enum,
                    type=sa.String(length=20),
                    existing_server_default='enrolled',
                    nullable=False)

    op.alter_column('student_enrollments', 'grade',
                    existing_type=grade_enum,
                    type=sa.String(length=5),
                    nullable=True)

    op.alter_column('student_enrollments', 'semester',
                    existing_type=semestertype_enum,
                    type=sa.String(length=50),
                    nullable=False)

    # Revert courses semester_offered enum
    op.alter_column('courses', 'semester_offered',
                    existing_type=semestertype_enum,
                    type=sa.String(length=50),
                    nullable=True)

    # Drop courses instructor_id FK and column
    op.drop_constraint('fk_courses_instructor_id_professors', 'courses', type_='foreignkey')
    op.drop_column('courses', 'instructor_id')

    # Drop departments FKs and columns
    op.drop_constraint('fk_departments_head_of_department_id_department_heads', 'departments', type_='foreignkey')
    op.drop_constraint('fk_departments_faculty_id_faculties', 'departments', type_='foreignkey')
    op.drop_column('departments', 'head_of_department_id')
    op.drop_column('departments', 'faculty_id')

    # Drop tables
    op.drop_table('deans')
    op.drop_table('department_heads')
    op.drop_table('professors')
    op.drop_table('faculties')

    # Drop enums
    userrole_enum.drop(op.get_bind(), checkfirst=True)
    dayofweek_enum.drop(op.get_bind(), checkfirst=True)
    grade_enum.drop(op.get_bind(), checkfirst=True)
    professortitle_enum.drop(op.get_bind(), checkfirst=True)
    examtype_enum.drop(op.get_bind(), checkfirst=True)
    enrollmentstatus_enum.drop(op.get_bind(), checkfirst=True)
    semestertype_enum.drop(op.get_bind(), checkfirst=True)
