"""Centralized enums for database and API validation."""

from enum import Enum

from sqlalchemy import Enum as SQLEnum


class SemesterType(str, Enum):
    """Academic semester types."""
    FALL = "Fall"
    SPRING = "Spring"
    SUMMER = "Summer"
    WINTER = "Winter"


def format_semester(term: "SemesterType", year: int) -> str:
    """Canonical year-qualified semester label, e.g. (SPRING, 2026) -> 'Spring 2026'.

    This is how ``schedules.semester`` and ``student_enrollments.semester`` are
    stored, so API endpoints take a (term, year) pair and build this label to
    query against. ``courses.semester_offered`` stores the bare term only.
    """
    return f"{term.value} {year}"


class EnrollmentStatus(str, Enum):
    """Student enrollment status."""
    ENROLLED = "enrolled"
    COMPLETED = "completed"
    WITHDRAWN = "withdrawn"
    FAILED = "failed"
    IN_PROGRESS = "in_progress"


class ExamType(str, Enum):
    """Types of exams."""
    MIDTERM = "midterm"
    FINAL = "final"
    QUIZ = "quiz"
    PRACTICAL = "practical"


class ProfessorTitle(str, Enum):
    """Academic titles for professors."""
    PROFESSOR = "Professor"
    ASSOCIATE_PROFESSOR = "Associate Professor"
    ASSISTANT_PROFESSOR = "Assistant Professor"
    LECTURER = "Lecturer"
    ADJUNCT_PROFESSOR = "Adjunct Professor"


class Grade(str, Enum):
    """Letter grades for student assessment."""
    A_PLUS = "A+"
    A = "A"
    A_MINUS = "A-"
    B_PLUS = "B+"
    B = "B"
    B_MINUS = "B-"
    C_PLUS = "C+"
    C = "C"
    C_MINUS = "C-"
    D_PLUS = "D+"
    D = "D"
    D_MINUS = "D-"
    F = "F"
    INCOMPLETE = "I"
    WITHDRAWN = "W"


class DayOfWeek(str, Enum):
    """Days of the week for schedules."""
    MONDAY = "Monday"
    TUESDAY = "Tuesday"
    WEDNESDAY = "Wednesday"
    THURSDAY = "Thursday"
    FRIDAY = "Friday"
    SATURDAY = "Saturday"
    SUNDAY = "Sunday"


class UserRole(str, Enum):
    """User roles in the system."""
    STUDENT = "student"
    PROFESSOR = "professor"
    DEPARTMENT_HEAD = "department_head"
    DEAN = "dean"
    ADMIN = "admin"


class AcademicStatus(str, Enum):
    """Student academic status."""
    ACTIVE = "active"
    ON_LEAVE = "on_leave"
    SUSPENDED = "suspended"
    GRADUATED = "graduated"
    WITHDRAWN = "withdrawn"


class Gender(str, Enum):
    """Student gender."""
    MALE = "male"
    FEMALE = "female"


# SQLAlchemy enum types for use in models
# Note: We use values_callable to ensure enum VALUES (not names) are used
SemesterTypeEnum = SQLEnum(*SemesterType._value2member_map_.keys(), name="semestertype")
EnrollmentStatusEnum = SQLEnum(*EnrollmentStatus._value2member_map_.keys(), name="enrollmentstatus")
ExamTypeEnum = SQLEnum(*ExamType._value2member_map_.keys(), name="examtype")
ProfessorTitleEnum = SQLEnum(*ProfessorTitle._value2member_map_.keys(), name="professortitle")
GradeEnum = SQLEnum(*Grade._value2member_map_.keys(), name="grade")
DayOfWeekEnum = SQLEnum(*DayOfWeek._value2member_map_.keys(), name="dayofweek")
UserRoleEnum = SQLEnum(*UserRole._value2member_map_.keys(), name="userrole")
AcademicStatusEnum = SQLEnum(*AcademicStatus._value2member_map_.keys(), name="academicstatus")
GenderEnum = SQLEnum(*Gender._value2member_map_.keys(), name="gender")
