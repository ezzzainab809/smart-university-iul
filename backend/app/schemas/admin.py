import re
from datetime import date

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.models.enums import AcademicStatus, Gender, ProfessorTitle

UNIVERSITY_EMAIL_DOMAIN = "@iul.edu.lb"
NAME_PATTERN = re.compile(r"^[A-Za-z؀-ۿ\s'-]+$")
STUDENT_NUMBER_PATTERN = re.compile(r"^\d{7}$")
EMPLOYEE_ID_PATTERN = re.compile(r"^EMP\d{4}$")
DEAN_EMPLOYEE_ID_PATTERN = re.compile(r"^DEAN\d{3,4}$")
LEBANESE_PHONE_PATTERN = re.compile(r"^(\+961|961|0)\d{7,8}$")
DEAN_CONTACT_EMAIL_PATTERN = re.compile(r"^dean\.[a-z][a-z\-_]*@iul\.edu\.lb$")
DEAN_TITLE_ALLOWED = {"Dean", "Associate Dean", "Acting Dean"}


def _validate_email_domain(v: str) -> str:
    if not v.lower().endswith(UNIVERSITY_EMAIL_DOMAIN):
        raise ValueError(f"Email must use the {UNIVERSITY_EMAIL_DOMAIN} domain")
    return v


def _validate_password_strength(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not re.search(r"[A-Za-z]", v):
        raise ValueError("Password must contain at least one letter")
    if not re.search(r"\d", v):
        raise ValueError("Password must contain at least one number")
    return v


def _validate_name(v: str | None) -> str | None:
    if v is None:
        return v
    if not NAME_PATTERN.match(v):
        raise ValueError("Name can only contain letters, spaces, hyphens, and apostrophes")
    return v


def _validate_student_number(v: str | None) -> str | None:
    if not v:
        return None
    if not STUDENT_NUMBER_PATTERN.match(v):
        raise ValueError("Student number must be exactly 7 digits (e.g., 2026001)")
    return v


def _validate_employee_id(v: str | None) -> str | None:
    if not v:
        return None
    if not EMPLOYEE_ID_PATTERN.match(v):
        raise ValueError("Employee ID must be EMP followed by 4 digits (e.g., EMP0108)")
    return v


def _validate_dean_employee_id(v: str | None) -> str | None:
    if not v:
        return None
    if not DEAN_EMPLOYEE_ID_PATTERN.match(v):
        raise ValueError(
            "Employee ID for a dean must be DEAN followed by 3 or 4 digits "
            "(e.g., DEAN001 or DEAN0123)"
        )
    return v


def _validate_dean_title(v: str | None) -> str | None:
    if v is None:
        return v
    if v not in DEAN_TITLE_ALLOWED:
        raise ValueError(
            "Title must be one of: " + ", ".join(sorted(DEAN_TITLE_ALLOWED))
        )
    return v


def _validate_term_date(v: date | None, field_label: str) -> date | None:
    if v is None:
        return v
    today = date.today()
    if v.year < 1950:
        raise ValueError(f"{field_label} seems too far in the past")
    if v.year > today.year + 10:
        raise ValueError(f"{field_label} seems unreasonably far in the future")
    return v


def _validate_dean_contact_email(v: str | None) -> str | None:
    if not v:
        return None
    if not DEAN_CONTACT_EMAIL_PATTERN.match(v.lower()):
        raise ValueError(
            "Dean contact email must be role-based (e.g., dean.engineering@iul.edu.lb)"
        )
    return v.lower()


def _validate_hire_date(v: date | None) -> date | None:
    if v is None:
        return v
    today = date.today()
    if v > today:
        raise ValueError("Hire date cannot be in the future")
    if v.year < 1950:
        raise ValueError("Hire date seems too far in the past")
    return v


def _validate_phone(v: str | None) -> str | None:
    if v is None or v.strip() == "":
        return None
    normalized = re.sub(r"[\s\-()]", "", v)
    if not LEBANESE_PHONE_PATTERN.match(normalized):
        raise ValueError("Phone must be a valid Lebanese number (e.g., +961 70 123 456)")
    return v


def _validate_birth_date(v: date | None) -> date | None:
    if v is None:
        return v
    today = date.today()
    if v > today:
        raise ValueError("Date of birth cannot be in the future")
    age = today.year - v.year - ((today.month, today.day) < (v.month, v.day))
    if age < 18:
        raise ValueError("Student must be at least 18 years old")
    if age > 60:
        raise ValueError("Date of birth seems too far in the past")
    return v


def _validate_enrollment_year(v: int | None) -> int | None:
    if v is None:
        return v
    current = date.today().year
    if v < current - 10 or v > current + 1:
        raise ValueError(
            f"Enrollment year must be between {current - 10} and {current + 1}"
        )
    return v


def _validate_expected_graduation(v: int | None) -> int | None:
    if v is None:
        return v
    current = date.today().year
    if v < current - 2 or v > current + 10:
        raise ValueError(
            f"Expected graduation year must be between {current - 2} and {current + 10}"
        )
    return v


class AdminStatsResponse(BaseModel):
    total_students: int
    total_courses: int
    total_departments: int
    total_conversations: int
    active_announcements: int


class AdminStudentCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    student_number: str | None = Field(default=None, max_length=50)
    enrollment_year: int
    department_id: int | None = None
    degree_plan_id: int | None = None
    rfid_tag: str | None = None
    academic_status: AcademicStatus = AcademicStatus.ACTIVE
    phone_number: str | None = Field(default=None, max_length=50)
    date_of_birth: date | None = None
    expected_graduation_year: int | None = None
    gender: Gender | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v))
    _check_password = field_validator("password")(lambda cls, v: _validate_password_strength(v))
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_student_number = field_validator("student_number")(lambda cls, v: _validate_student_number(v))
    _check_enrollment_year = field_validator("enrollment_year")(lambda cls, v: _validate_enrollment_year(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_dob = field_validator("date_of_birth")(lambda cls, v: _validate_birth_date(v))
    _check_grad_year = field_validator("expected_graduation_year")(lambda cls, v: _validate_expected_graduation(v))

    @model_validator(mode="after")
    def _check_graduation_after_enrollment_create(self):
        if (
            self.expected_graduation_year is not None
            and self.enrollment_year is not None
            and self.expected_graduation_year <= self.enrollment_year
        ):
            raise ValueError("Expected graduation year must be after enrollment year")
        return self


class AdminStudentUpdate(BaseModel):
    email: EmailStr | None = None
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    student_number: str | None = Field(default=None, min_length=1, max_length=50)
    enrollment_year: int | None = None
    department_id: int | None = None
    degree_plan_id: int | None = None
    rfid_tag: str | None = None
    is_active: bool | None = None
    academic_status: AcademicStatus | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    date_of_birth: date | None = None
    expected_graduation_year: int | None = None
    gender: Gender | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v) if v else v)
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_student_number = field_validator("student_number")(lambda cls, v: _validate_student_number(v))
    _check_enrollment_year = field_validator("enrollment_year")(lambda cls, v: _validate_enrollment_year(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_dob = field_validator("date_of_birth")(lambda cls, v: _validate_birth_date(v))
    _check_grad_year = field_validator("expected_graduation_year")(lambda cls, v: _validate_expected_graduation(v))

    @model_validator(mode="after")
    def _check_graduation_after_enrollment_update(self):
        if (
            self.expected_graduation_year is not None
            and self.enrollment_year is not None
            and self.expected_graduation_year <= self.enrollment_year
        ):
            raise ValueError("Expected graduation year must be after enrollment year")
        return self


class AdminDeanRead(BaseModel):
    id: int
    user_id: int
    employee_id: str
    first_name: str
    last_name: str
    faculty_id: int
    faculty_name: str | None = None
    faculty_code: str | None = None
    title: str
    appointment_date: date
    term_start: date
    term_end: date | None = None
    office_location: str | None = None
    office_hours: str | None = None
    phone_number: str | None = None
    contact_email: str | None = None
    bio: str | None = None
    email: str
    is_active: bool

    model_config = {"from_attributes": True}


class AdminDeanCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    employee_id: str | None = Field(default=None, max_length=50)
    faculty_id: int
    title: str = Field(min_length=1, max_length=50)
    appointment_date: date
    term_start: date
    term_end: date | None = None
    office_location: str | None = Field(default=None, max_length=200)
    office_hours: str | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    contact_email: str | None = None
    bio: str | None = None
    rfid_tag: str | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v))
    _check_password = field_validator("password")(lambda cls, v: _validate_password_strength(v))
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_employee_id = field_validator("employee_id")(lambda cls, v: _validate_dean_employee_id(v))
    _check_title = field_validator("title")(lambda cls, v: _validate_dean_title(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_contact_email = field_validator("contact_email")(lambda cls, v: _validate_dean_contact_email(v))
    _check_appt = field_validator("appointment_date")(
        lambda cls, v: _validate_term_date(v, "Appointment date")
    )
    _check_term_start = field_validator("term_start")(
        lambda cls, v: _validate_term_date(v, "Term start")
    )
    _check_term_end = field_validator("term_end")(
        lambda cls, v: _validate_term_date(v, "Term end")
    )

    @model_validator(mode="after")
    def _check_term_end_after_start(self):
        if (
            self.term_end is not None
            and self.term_start is not None
            and self.term_end <= self.term_start
        ):
            raise ValueError("Term end must be after term start")
        return self


class AdminDeanUpdate(BaseModel):
    email: EmailStr | None = None
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    employee_id: str | None = Field(default=None, max_length=50)
    faculty_id: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=50)
    appointment_date: date | None = None
    term_start: date | None = None
    term_end: date | None = None
    office_location: str | None = Field(default=None, max_length=200)
    office_hours: str | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    contact_email: str | None = None
    bio: str | None = None
    rfid_tag: str | None = None
    is_active: bool | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v) if v else v)
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_employee_id = field_validator("employee_id")(lambda cls, v: _validate_dean_employee_id(v))
    _check_title = field_validator("title")(lambda cls, v: _validate_dean_title(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_contact_email = field_validator("contact_email")(lambda cls, v: _validate_dean_contact_email(v))
    _check_appt = field_validator("appointment_date")(
        lambda cls, v: _validate_term_date(v, "Appointment date")
    )
    _check_term_start = field_validator("term_start")(
        lambda cls, v: _validate_term_date(v, "Term start")
    )
    _check_term_end = field_validator("term_end")(
        lambda cls, v: _validate_term_date(v, "Term end")
    )

    @model_validator(mode="after")
    def _check_term_end_after_start(self):
        if (
            self.term_end is not None
            and self.term_start is not None
            and self.term_end <= self.term_start
        ):
            raise ValueError("Term end must be after term start")
        return self


class FacultyRead(BaseModel):
    id: int
    name: str
    code: str
    description: str | None = None
    established_year: int | None = None

    model_config = {"from_attributes": True}


class AdminProfessorRead(BaseModel):
    id: int
    user_id: int
    employee_id: str
    first_name: str
    last_name: str
    department_id: int | None = None
    department_name: str | None = None
    title: str
    specialization: str | None = None
    hire_date: date | None = None
    office_location: str | None = None
    office_hours: str | None = None
    phone_number: str | None = None
    contact_email: str | None = None
    bio: str | None = None
    email: str
    is_active: bool
    is_teaching: bool
    roles: list[str]

    model_config = {"from_attributes": True}


class AdminProfessorCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    employee_id: str | None = Field(default=None, max_length=50)
    department_id: int
    title: ProfessorTitle = ProfessorTitle.LECTURER
    specialization: str | None = Field(default=None, max_length=200)
    hire_date: date | None = None
    office_location: str | None = Field(default=None, max_length=200)
    office_hours: str | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    contact_email: EmailStr | None = None
    bio: str | None = None
    rfid_tag: str | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v))
    _check_password = field_validator("password")(lambda cls, v: _validate_password_strength(v))
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_employee_id = field_validator("employee_id")(lambda cls, v: _validate_employee_id(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_hire_date = field_validator("hire_date")(lambda cls, v: _validate_hire_date(v))


class PromoteToDeanPayload(BaseModel):
    title: str = Field(min_length=1, max_length=50)
    office_location: str | None = Field(default=None, max_length=200)
    office_hours: str | None = None
    continue_teaching: bool = False
    # Optional overrides (defaults: copy from professor)
    phone_number: str | None = Field(default=None, max_length=50)
    contact_email: str | None = None
    bio: str | None = None

    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_dean_email = field_validator("contact_email")(lambda cls, v: _validate_dean_contact_email(v))


class AdminProfessorUpdate(BaseModel):
    email: EmailStr | None = None
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    employee_id: str | None = Field(default=None, max_length=50)
    department_id: int | None = None
    title: ProfessorTitle | None = None
    specialization: str | None = Field(default=None, max_length=200)
    hire_date: date | None = None
    office_location: str | None = Field(default=None, max_length=200)
    office_hours: str | None = None
    phone_number: str | None = Field(default=None, max_length=50)
    contact_email: EmailStr | None = None
    bio: str | None = None
    rfid_tag: str | None = None
    is_active: bool | None = None

    _check_email = field_validator("email")(lambda cls, v: _validate_email_domain(v) if v else v)
    _check_first_name = field_validator("first_name")(lambda cls, v: _validate_name(v))
    _check_last_name = field_validator("last_name")(lambda cls, v: _validate_name(v))
    _check_employee_id = field_validator("employee_id")(lambda cls, v: _validate_employee_id(v))
    _check_phone = field_validator("phone_number")(lambda cls, v: _validate_phone(v))
    _check_hire_date = field_validator("hire_date")(lambda cls, v: _validate_hire_date(v))
