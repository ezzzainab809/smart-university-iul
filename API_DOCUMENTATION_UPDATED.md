# Smart University Assistant - API Documentation (Updated)

**Base URL:** `http://localhost:8000`
**API Version:** 1.1.0
**Authentication:** JWT Bearer Token (OAuth2)

---

## Table of Contents

1. [General Information](#1-general-information)
2. [New Enums](#2-new-enums)
3. [Changes to Existing APIs](#3-changes-to-existing-apis)
4. [Professors API](#4-professors-api-apiprofessors)
5. [Department Heads API](#5-department-heads-api-apidepartment-heads)
6. [Deans API](#6-deans-api-apideans)
7. [Quick Reference](#7-quick-reference)

---

## 1. General Information

### Authentication Model

The API uses **JWT Bearer tokens**. After login, include the token in all authenticated requests:

```
Authorization: Bearer <access_token>
```

### Roles (Updated)

| Role | Description |
|------|-------------|
| `student` | Authenticated student. Can access personal academic data, chat with the AI, and view public data. |
| `professor` | **NEW** - Faculty member who teaches courses and manages student grades. |
| `department_head` | **NEW** - Head of a department with oversight over professors, courses, and students. |
| `dean` | **NEW** - Faculty executive with oversight over departments and department heads. |
| `admin` | University administrator. Full CRUD access to all university data, RAG management, and dashboard stats. |

### Common Error Format

All errors return JSON with a `detail` field:

```json
{
  "detail": "Error description here"
}
```

### Pagination

List endpoints that support pagination accept these query parameters:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `skip` | integer | `0` | Number of records to skip (min: 0) |
| `limit` | integer | `50` | Number of records to return (min: 1, max: 100) |

---

## 2. New Enums

All text-based fields now use validated enums at the database level. Sending invalid enum values will result in a validation error.

### SemesterType

| Value | Description |
|-------|-------------|
| `Fall` | Fall semester |
| `Spring` | Spring semester |
| `Summer` | Summer semester |
| `Winter` | Winter semester |

### EnrollmentStatus

| Value | Description |
|-------|-------------|
| `enrolled` | Currently enrolled in course |
| `completed` | Successfully completed course |
| `withdrawn` | Withdrew from course |
| `failed` | Failed the course |
| `in_progress` | Course in progress |

### ExamType

| Value | Description |
|-------|-------------|
| `midterm` | Midterm exam |
| `final` | Final exam |
| `quiz` | Quiz |
| `practical` | Practical exam |

### ProfessorTitle

| Value | Description |
|-------|-------------|
| `Professor` | Full professor |
| `Associate Professor` | Associate professor |
| `Assistant Professor` | Assistant professor |
| `Lecturer` | Lecturer |
| `Adjunct Professor` | Adjunct professor |

### Grade

| Value | Description |
|-------|-------------|
| `A+` | A plus |
| `A` | A |
| `A-` | A minus |
| `B+` | B plus |
| `B` | B |
| `B-` | B minus |
| `C+` | C plus |
| `C` | C |
| `C-` | C minus |
| `D+` | D plus |
| `D` | D |
| `D-` | D minus |
| `F` | Fail |
| `I` | Incomplete |
| `W` | Withdrawn |

### DayOfWeek

| Value | Description |
|-------|-------------|
| `Monday` | Monday |
| `Tuesday` | Tuesday |
| `Wednesday` | Wednesday |
| `Thursday` | Thursday |
| `Friday` | Friday |
| `Saturday` | Saturday |
| `Sunday` | Sunday |

### UserRole

| Value | Description |
|-------|-------------|
| `student` | Student |
| `professor` | Professor |
| `department_head` | Department Head |
| `dean` | Dean |
| `admin` | Administrator |

---

## 3. Changes to Existing APIs

### Authentication - POST `/api/auth/register`

**Purpose:** Register a new user account. Now supports all 5 roles.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Updated Request Body:**

```json
{
  "email": "professor@iul.edu.lb",
  "password": "securepassword123",
  "role": "professor",
  "first_name": "Ahmad",
  "last_name": "Khalil"
}
```

**Role-Specific Fields:**

| Field | Required for Role | Type | Description |
|-------|-------------------|------|-------------|
| `student_number` | `student` | string | University student number |
| `department_id` | `student`, `professor` | integer | Department FK |
| `employee_id` | `professor`, `department_head`, `dean` | string | Employee ID |
| `title` | `professor` | ProfessorTitle enum | Job title |
| `title` | `department_head`, `dean` | string | Job title |
| `specialization` | `professor` | string (optional) | Field of specialization |
| `faculty_id` | `dean` | integer | Faculty FK |
| `appointment_date` | `department_head`, `dean` | date (YYYY-MM-DD) | Date of appointment |
| `term_start` | `department_head`, `dean` | date (YYYY-MM-DD) | Term start date |

**Registration Examples:**

*Professor:*
```json
{
  "email": "professor@iul.edu.lb",
  "password": "pass123",
  "role": "professor",
  "first_name": "Ahmad",
  "last_name": "Khalil",
  "employee_id": "EMP001",
  "department_id": 1,
  "title": "Professor",
  "specialization": "Artificial Intelligence"
}
```

*Department Head:*
```json
{
  "email": "dept_head@iul.edu.lb",
  "password": "pass123",
  "role": "department_head",
  "first_name": "Rabih",
  "last_name": "Wazneh",
  "employee_id": "DH001",
  "department_id": 1,
  "title": "Department Head",
  "appointment_date": "2023-09-01",
  "term_start": "2023-09-01"
}
```

*Dean:*
```json
{
  "email": "dean@iul.edu.lb",
  "password": "pass123",
  "role": "dean",
  "first_name": "John",
  "last_name": "Smith",
  "employee_id": "DEAN001",
  "faculty_id": 1,
  "title": "Dean",
  "appointment_date": "2022-09-01",
  "term_start": "2022-09-01"
}
```

---

### Students - GET `/api/students/me/courses`

**Purpose:** Get the student's enrolled courses, optionally filtered by semester.

**Auth Required:** Student

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `semester` | SemesterType enum | No | Filter by semester: `Fall`, `Spring`, `Summer`, `Winter` |

**Updated Response:**

```json
[
  {
    "id": 1,
    "course_id": 5,
    "course_code": "CCE301",
    "course_name": "Digital Signal Processing",
    "credits": 3,
    "semester": "Spring",
    "grade": "A",
    "status": "completed"
  }
]
```

**Field Changes:**
- `semester` - Now uses SemesterType enum (was "Spring 2026", now just "Spring")
- `grade` - Now uses Grade enum (A+, A, A-, B+, B, B-, C+, C, C-, D+, D, D-, F, I, W)
- `status` - Now uses EnrollmentStatus enum: `enrolled`, `completed`, `withdrawn`, `failed`, `in_progress`

---

### Courses - GET/POST `/api/courses/`

**Purpose:** List/create courses.

**Updated Response (includes new instructor field):**

```json
{
  "id": 1,
  "code": "CCE201",
  "name": "Data Structures",
  "description": "Study of fundamental data structures...",
  "credits": 3,
  "department_id": 1,
  "department_name": "Computer & Communications Engineering",
  "semester_offered": "Fall",
  "is_active": true,
  "instructor_id": 1,
  "instructor": {
    "id": 1,
    "first_name": "Ahmad",
    "last_name": "Khalil",
    "title": "Professor"
  }
}
```

**Field Changes:**
- `semester_offered` - Now uses SemesterType enum: `Fall`, `Spring`, `Summer`, `Winter`
- `instructor_id` - **NEW**: FK to professors table
- `instructor` - **NEW**: Nested object with professor details

---

### Schedules - GET/POST `/api/schedules/`

**Updated Request/Response Fields:**

```json
{
  "id": 1,
  "course_id": 5,
  "semester": "Spring",
  "day_of_week": "Monday",
  "start_time": "08:00:00",
  "end_time": "09:30:00"
}
```

**Field Changes:**
- `semester` - Now uses SemesterType enum
- `day_of_week` - Now uses DayOfWeek enum: `Monday`, `Tuesday`, `Wednesday`, `Thursday`, `Friday`, `Saturday`, `Sunday`

---

### Exams - GET/POST `/api/exams/`

**Updated Request/Response Fields:**

```json
{
  "id": 1,
  "course_id": 5,
  "semester": "Spring",
  "exam_type": "midterm",
  "exam_date": "2026-03-15",
  "start_time": "09:00:00",
  "end_time": "11:00:00"
}
```

**Field Changes:**
- `semester` - Now uses SemesterType enum
- `exam_type` - Now uses ExamType enum: `midterm`, `final`, `quiz`, `practical`

---

### Departments - GET/POST `/api/departments/`

**Updated Response Fields:**

```json
{
  "id": 1,
  "name": "Computer & Communications Engineering",
  "code": "CCE",
  "description": "The CCE department focuses on...",
  "head_of_department_id": 1,
  "faculty_id": 1,
  "building": "Engineering Building",
  "contact_email": "cce@iul.edu.lb",
  "faculty": {
    "id": 1,
    "name": "Faculty of Engineering",
    "code": "ENG"
  }
}
```

**Field Changes:**
- `head_of_department` - **CHANGED** from string to `head_of_department_id` (integer FK to department_heads table)
- `faculty_id` - **NEW**: FK to faculties table
- `faculty` - **NEW**: Nested object with faculty details

---

## 4. Professors API (`/api/professors`)

Endpoints for authenticated professors to manage their courses, view students, and enter grades.

---

### GET `/api/professors/me/profile`

**Purpose:** Get the authenticated professor's profile information.

**Auth Required:** Professor

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "employee_id": "EMP001",
  "first_name": "Ahmad",
  "last_name": "Khalil",
  "title": "Professor",
  "specialization": "Artificial Intelligence",
  "office_location": "Engineering Building, Room 305",
  "department": {
    "id": 1,
    "name": "Computer & Communications Engineering",
    "code": "CCE"
  },
  "email": "ahmad.khalil@iul.edu.lb"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Professor record PK |
| `employee_id` | string | Employee ID |
| `first_name` | string | First name |
| `last_name` | string | Last name |
| `title` | ProfessorTitle enum | Academic title |
| `specialization` | string or null | Field of specialization |
| `office_location` | string or null | Office location |
| `department` | object | Department details |
| `email` | string | Email address |

---

### GET `/api/professors/me/courses`

**Purpose:** Get courses taught by the authenticated professor, optionally filtered by semester.

**Auth Required:** Professor

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `semester` | SemesterType enum | No | `null` | Filter by semester (`Fall`, `Spring`, `Summer`, `Winter`) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 5,
    "code": "CCE301",
    "name": "Digital Signal Processing",
    "description": "Study of digital signal processing fundamentals...",
    "credits": 3,
    "semester_offered": "Spring",
    "is_active": true
  }
]
```

---

### GET `/api/professors/me/courses/{course_id}/students`

**Purpose:** Get all students enrolled in a specific course taught by the professor.

**Auth Required:** Professor

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `course_id` | integer | Course ID |

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `semester` | SemesterType enum | Yes | Semester (`Fall`, `Spring`, `Summer`, `Winter`) |

**Success Response: `200 OK`**

```json
{
  "students": [
    {
      "enrollment_id": 1,
      "student_id": 2,
      "student_number": "88375",
      "first_name": "Sara",
      "last_name": "Ahmad",
      "email": "sara@iul.edu.lb",
      "grade": null,
      "status": "enrolled"
    },
    {
      "enrollment_id": 2,
      "student_id": 3,
      "student_number": "88376",
      "first_name": "Mohamed",
      "last_name": "Hassan",
      "email": "mohamed@iul.edu.lb",
      "grade": "A",
      "status": "completed"
    }
  ]
}
```

**Error Response:**

```json
{
  "error": "You don't teach this course"
}
```

---

### PUT `/api/professors/me/grades/{enrollment_id}`

**Purpose:** Update a student's grade for a course enrollment.

**Auth Required:** Professor

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `enrollment_id` | integer | Enrollment record ID |

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "grade": "A"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `grade` | Grade enum | Yes | Grade: `A+`, `A`, `A-`, `B+`, `B`, `B-`, `C+`, `C`, `C-`, `D+`, `D`, `D-`, `F`, `I`, `W` |

**Success Response: `200 OK`**

```json
{
  "success": true,
  "enrollment_id": 1,
  "grade": "A"
}
```

---

### GET `/api/professors/me/students/{student_id}/academic`

**Purpose:** Get academic information for a specific student (GPA, completed courses, degree progress).

**Auth Required:** Professor

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `student_id` | integer | Student ID |

**Success Response: `200 OK`**

```json
{
  "student_id": 2,
  "student_number": "88375",
  "first_name": "Sara",
  "last_name": "Ahmad",
  "gpa": 3.45,
  "total_credits_earned": 78,
  "total_credits_attempted": 82,
  "completed_courses": [
    {
      "course_code": "CCE201",
      "course_name": "Data Structures",
      "grade": "A",
      "credits": 3,
      "semester": "Fall"
    },
    {
      "course_code": "CCE202",
      "course_name": "Algorithms",
      "grade": "B+",
      "credits": 3,
      "semester": "Spring"
    }
  ]
}
```

---

### GET `/api/professors/me/schedule`

**Purpose:** Get the teaching schedule for the authenticated professor.

**Auth Required:** Professor

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `semester` | SemesterType enum | Yes | Semester (`Fall`, `Spring`, `Summer`, `Winter`) |

**Success Response: `200 OK`**

```json
{
  "semester": "Spring",
  "schedule": [
    {
      "course_code": "CCE301",
      "course_name": "Digital Signal Processing",
      "day_of_week": "Monday",
      "start_time": "08:00:00",
      "end_time": "09:30:00",
      "room": "301",
      "building": "Engineering Building"
    },
    {
      "course_code": "CCE301",
      "course_name": "Digital Signal Processing",
      "day_of_week": "Wednesday",
      "start_time": "10:00:00",
      "end_time": "11:30:00",
      "room": "301",
      "building": "Engineering Building"
    }
  ]
}
```

---

## 5. Department Heads API (`/api/department-heads`)

Endpoints for authenticated department heads to manage their department.

---

### GET `/api/department-heads/me/profile`

**Purpose:** Get the authenticated department head's profile.

**Auth Required:** Department Head

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "employee_id": "DH001",
  "first_name": "Rabih",
  "last_name": "Wazneh",
  "title": "Department Head",
  "appointment_date": "2023-09-01",
  "term_start": "2023-09-01",
  "term_end": null,
  "department": {
    "id": 1,
    "name": "Computer & Communications Engineering",
    "code": "CCE"
  },
  "email": "rabih.wazneh@iul.edu.lb"
}
```

---

### GET `/api/department-heads/department/statistics`

**Purpose:** Get statistics for the department head's department.

**Auth Required:** Department Head

**Success Response: `200 OK`**

```json
{
  "department_id": 1,
  "department_name": "Computer & Communications Engineering",
  "total_students": 150,
  "total_professors": 12,
  "total_courses": 25,
  "average_gpa": 3.25,
  "enrolled_this_semester": 45
}
```

| Field | Type | Description |
|-------|------|-------------|
| `department_id` | integer | Department ID |
| `department_name` | string | Department name |
| `total_students` | integer | Total students in department |
| `total_professors` | integer | Total professors in department |
| `total_courses` | integer | Total courses offered |
| `average_gpa` | float | Average GPA of department students |
| `enrolled_this_semester` | integer | Students enrolled this semester |

---

### GET `/api/department-heads/department/professors`

**Purpose:** Get all professors in the department.

**Auth Required:** Department Head

**Success Response: `200 OK`**

```json
{
  "professors": [
    {
      "id": 1,
      "employee_id": "EMP001",
      "first_name": "Ahmad",
      "last_name": "Khalil",
      "title": "Professor",
      "specialization": "Artificial Intelligence",
      "email": "ahmad.khalil@iul.edu.lb"
    },
    {
      "id": 2,
      "employee_id": "EMP002",
      "first_name": "Fatima",
      "last_name": "Al-Hassan",
      "title": "Associate Professor",
      "specialization": "Software Engineering",
      "email": "fatima.al-hassan@iul.edu.lb"
    }
  ]
}
```

---

### GET `/api/department-heads/department/courses`

**Purpose:** Get all courses offered by the department.

**Auth Required:** Department Head

**Success Response: `200 OK`**

```json
{
  "courses": [
    {
      "id": 1,
      "code": "CCE201",
      "name": "Data Structures",
      "credits": 3,
      "semester_offered": "Fall",
      "is_active": true,
      "instructor_id": 2,
      "instructor": "Fatima Al-Hassan"
    },
    {
      "id": 5,
      "code": "CCE301",
      "name": "Digital Signal Processing",
      "credits": 3,
      "semester_offered": "Spring",
      "is_active": true,
      "instructor_id": 1,
      "instructor": "Ahmad Khalil"
    }
  ]
}
```

---

### GET `/api/department-heads/department/students`

**Purpose:** Get all students in the department.

**Auth Required:** Department Head

**Success Response: `200 OK`**

```json
{
  "students": [
    {
      "id": 1,
      "student_number": "88374",
      "first_name": "Mostafa",
      "last_name": "Hussein",
      "email": "mostafa@iul.edu.lb",
      "enrollment_year": 2021,
      "gpa": 3.45
    },
    {
      "id": 2,
      "student_number": "88375",
      "first_name": "Sara",
      "last_name": "Ahmad",
      "email": "sara@iul.edu.lb",
      "enrollment_year": 2021,
      "gpa": 3.75
    }
  ]
}
```

---

### POST `/api/department-heads/department/announcements`

**Purpose:** Create a department-level announcement.

**Auth Required:** Department Head

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "title": "Midterm Schedule Updated",
  "content": "The midterm exam schedule has been updated. Please check the exams page for details.",
  "priority": "high"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `title` | string | Yes | - | Announcement title |
| `content` | string | Yes | - | Announcement content |
| `priority` | string | No | `"normal"` | Priority level (`low`, `normal`, `high`) |

**Success Response: `200 OK`**

```json
{
  "id": 10,
  "title": "Midterm Schedule Updated",
  "content": "The midterm exam schedule has been updated...",
  "department_id": 1,
  "priority": "high",
  "is_active": true,
  "created_at": "2026-04-20T10:00:00"
}
```

---

## 6. Deans API (`/api/deans`)

Endpoints for authenticated deans to manage their faculty.

---

### GET `/api/deans/me/profile`

**Purpose:** Get the authenticated dean's profile.

**Auth Required:** Dean

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "employee_id": "DEAN001",
  "first_name": "John",
  "last_name": "Smith",
  "title": "Dean",
  "appointment_date": "2022-09-01",
  "term_start": "2022-09-01",
  "term_end": null,
  "faculty": {
    "id": 1,
    "name": "Faculty of Engineering",
    "code": "ENG"
  },
  "email": "john.smith@iul.edu.lb"
}
```

---

### GET `/api/deans/faculty/statistics`

**Purpose:** Get statistics for the dean's faculty.

**Auth Required:** Dean

**Success Response: `200 OK`**

```json
{
  "faculty_id": 1,
  "faculty_name": "Faculty of Engineering",
  "total_departments": 5,
  "total_students": 850,
  "total_professors": 75,
  "total_department_heads": 5,
  "faculty_average_gpa": 3.18
}
```

| Field | Type | Description |
|-------|------|-------------|
| `faculty_id` | integer | Faculty ID |
| `faculty_name` | string | Faculty name |
| `total_departments` | integer | Total departments in faculty |
| `total_students` | integer | Total students across all departments |
| `total_professors` | integer | Total professors across all departments |
| `total_department_heads` | integer | Total department heads |
| `faculty_average_gpa` | float | Average GPA across faculty |

---

### GET `/api/deans/faculty/departments`

**Purpose:** Get all departments in the faculty.

**Auth Required:** Dean

**Success Response: `200 OK`**

```json
{
  "departments": [
    {
      "id": 1,
      "name": "Computer & Communications Engineering",
      "code": "CCE",
      "head_of_department_id": 1,
      "head_name": "Rabih Wazneh",
      "total_students": 150,
      "total_professors": 12
    },
    {
      "id": 2,
      "name": "Electrical Engineering",
      "code": "EE",
      "head_of_department_id": 2,
      "head_name": "Jane Doe",
      "total_students": 180,
      "total_professors": 15
    },
    {
      "id": 3,
      "name": "Mechanical Engineering",
      "code": "ME",
      "head_of_department_id": 3,
      "head_name": "Bob Johnson",
      "total_students": 200,
      "total_professors": 18
    }
  ]
}
```

---

### GET `/api/deans/faculty/department-heads`

**Purpose:** Get all department heads in the faculty.

**Auth Required:** Dean

**Success Response: `200 OK`**

```json
{
  "department_heads": [
    {
      "id": 1,
      "employee_id": "DH001",
      "first_name": "Rabih",
      "last_name": "Wazneh",
      "department": {
        "id": 1,
        "name": "Computer & Communications Engineering",
        "code": "CCE"
      },
      "title": "Department Head",
      "email": "rabih.wazneh@iul.edu.lb"
    },
    {
      "id": 2,
      "employee_id": "DH002",
      "first_name": "Jane",
      "last_name": "Doe",
      "department": {
        "id": 2,
        "name": "Electrical Engineering",
        "code": "EE"
      },
      "title": "Department Head",
      "email": "jane.doe@iul.edu.lb"
    }
  ]
}
```

---

### PUT `/api/deans/faculty/departments/{department_id}/head`

**Purpose:** Assign a department head to a department.

**Auth Required:** Dean

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `department_id` | integer | Department ID |

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `dept_head_id` | integer | Yes | The department head ID to assign |

**Success Response: `200 OK`**

```json
{
  "success": true,
  "department_id": 1,
  "head_of_department_id": 3,
  "message": "Department head assigned successfully"
}
```

---

### POST `/api/deans/faculty/announcements`

**Purpose:** Create a faculty-level announcement.

**Auth Required:** Dean

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "title": "Faculty Research Symposium",
  "content": "The annual research symposium will be held on May 15th, 2026. All faculty and students are encouraged to attend.",
  "priority": "high"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `title` | string | Yes | - | Announcement title |
| `content` | string | Yes | - | Announcement content |
| `priority` | string | No | `"normal"` | Priority level (`low`, `normal`, `high`) |

**Success Response: `200 OK`**

```json
{
  "id": 11,
  "title": "Faculty Research Symposium",
  "content": "The annual research symposium will be held on...",
  "department_id": null,
  "priority": "high",
  "is_active": true,
  "created_at": "2026-04-20T11:00:00"
}
```

---

### POST `/api/deans/faculty/departments`

**Purpose:** Create a new department under the faculty.

**Auth Required:** Dean

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "name": "Biomedical Engineering",
  "code": "BME",
  "description": "Department of Biomedical Engineering focusing on medical technology and healthcare innovation."
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `name` | string | Yes | - | Department name |
| `code` | string | Yes | - | Department code (unique) |
| `description` | string | No | `null` | Department description |

**Success Response: `200 OK`**

```json
{
  "id": 6,
  "name": "Biomedical Engineering",
  "code": "BME",
  "description": "Department of Biomedical Engineering...",
  "faculty_id": 1,
  "head_of_department_id": null
}
```

---

## 7. Quick Reference

### All Endpoints

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| **Authentication** | | | |
| `POST` | `/api/auth/login` | None | Login (email/password) |
| `POST` | `/api/auth/register` | Admin | Register new user (all roles) |
| `POST` | `/api/auth/rfid` | None | RFID login (hardware kiosk) |
| `GET` | `/api/auth/me` | Any | Get current user |
| **Chat** | | | |
| `POST` | `/api/chat/` | Any | Send message to AI |
| `POST` | `/api/chat/public` | None | Public AI chat |
| `GET` | `/api/chat/sessions` | Any | List chat sessions |
| `GET` | `/api/chat/sessions/{id}` | Any | Get session messages |
| `DELETE` | `/api/chat/sessions/{id}` | Any | Delete session |
| **Students** | | | |
| `GET` | `/api/students/me/profile` | Student | My profile |
| `GET` | `/api/students/me/courses` | Student | My enrolled courses |
| `GET` | `/api/students/me/gpa` | Student | My GPA |
| `GET` | `/api/students/me/degree-progress` | Student | My degree progress |
| `GET` | `/api/students/me/financial` | Student | My financial summary |
| `GET` | `/api/students/me/schedule` | Student | My class schedule |
| **Professors** | | | |
| `GET` | `/api/professors/me/profile` | Professor | My profile |
| `GET` | `/api/professors/me/courses` | Professor | My courses |
| `GET` | `/api/professors/me/courses/{id}/students` | Professor | Course students |
| `PUT` | `/api/professors/me/grades/{id}` | Professor | Update grade |
| `GET` | `/api/professors/me/students/{id}/academic` | Professor | Student info |
| `GET` | `/api/professors/me/schedule` | Professor | My schedule |
| **Department Heads** | | | |
| `GET` | `/api/department-heads/me/profile` | Dept Head | My profile |
| `GET` | `/api/department-heads/department/statistics` | Dept Head | Dept stats |
| `GET` | `/api/department-heads/department/professors` | Dept Head | Dept professors |
| `GET` | `/api/department-heads/department/courses` | Dept Head | Dept courses |
| `GET` | `/api/department-heads/department/students` | Dept Head | Dept students |
| `POST` | `/api/department-heads/department/announcements` | Dept Head | Create announcement |
| **Deans** | | | |
| `GET` | `/api/deans/me/profile` | Dean | My profile |
| `GET` | `/api/deans/faculty/statistics` | Dean | Faculty stats |
| `GET` | `/api/deans/faculty/departments` | Dean | Faculty departments |
| `GET` | `/api/deans/faculty/department-heads` | Dean | Faculty dept heads |
| `PUT` | `/api/deans/faculty/departments/{id}/head` | Dean | Assign dept head |
| `POST` | `/api/deans/faculty/announcements` | Dean | Create announcement |
| `POST` | `/api/deans/faculty/departments` | Dean | Create department |
| **Courses** | | | |
| `GET` | `/api/courses/` | None | List courses |
| `GET` | `/api/courses/{id}` | None | Get course |
| `POST` | `/api/courses/` | Admin | Create course |
| `PUT` | `/api/courses/{id}` | Admin | Update course |
| `DELETE` | `/api/courses/{id}` | Admin | Delete course |
| `POST` | `/api/courses/prerequisites` | Admin | Add prerequisite |
| `DELETE` | `/api/courses/prerequisites/{id}` | Admin | Remove prerequisite |
| **Departments** | | | |
| `GET` | `/api/departments/` | None | List departments |
| `GET` | `/api/departments/{id}` | None | Get department |
| `POST` | `/api/departments/` | Admin | Create department |
| `PUT` | `/api/departments/{id}` | Admin | Update department |
| `DELETE` | `/api/departments/{id}` | Admin | Delete department |
| **Schedules** | | | |
| `GET` | `/api/schedules/` | None | List schedules |
| `POST` | `/api/schedules/` | Admin | Create schedule |
| `PUT` | `/api/schedules/{id}` | Admin | Update schedule |
| `DELETE` | `/api/schedules/{id}` | Admin | Delete schedule |
| **Exams** | | | |
| `GET` | `/api/exams/` | None | List exams |
| `POST` | `/api/exams/` | Admin | Create exam |
| `DELETE` | `/api/exams/{id}` | Admin | Delete exam |
| **Announcements** | | | |
| `GET` | `/api/announcements/` | None | List announcements |
| `POST` | `/api/announcements/` | Admin | Create announcement |
| `PUT` | `/api/announcements/{id}` | Admin | Update announcement |
| `DELETE` | `/api/announcements/{id}` | Admin | Delete announcement |
| **Other** | | | |
| `GET` | `/api/admin/stats` | Admin | Dashboard stats |
| `GET` | `/api/admin/users` | Admin | List users |
| `GET` | `/` | None | API info |
| `GET` | `/health` | None | Health check |

---

## Important Migration Notes

1. **Semester fields** - Now use only season names (`Fall`, `Spring`, `Summer`, `Winter`). Year tracking removed from semester field.

2. **Grade fields** - Now use exact Grade enum values (`A+`, `A`, `A-`, `B+`, `B`, `B-`, `C+`, `C`, `C-`, `D+`, `D`, `D-`, `F`, `I`, `W`).

3. **Status fields** - For enrollments, use: `enrolled`, `completed`, `withdrawn`, `failed`, `in_progress`.

4. **Exam types** - Strictly: `midterm`, `final`, `quiz`, `practical`.

5. **Days of week** - Full names: `Monday`, `Tuesday`, `Wednesday`, `Thursday`, `Friday`, `Saturday`, `Sunday`.

6. **Department head** - Changed from string name to `head_of_department_id` (integer FK).

7. **Courses** - Now have `instructor_id` FK and nested `instructor` object.

8. **Departments** - Now have `faculty_id` FK and nested `faculty` object.

---

## Error Reference

### Role-Specific Errors

| Error | When It Occurs |
|-------|----------------|
| `"Professor access required"` | Non-professor accessing professor endpoints |
| `"Department head access required"` | Non-department-head accessing department head endpoints |
| `"Dean access required"` | Non-dean accessing dean endpoints |
| `"Professor profile not found"` | User has professor role but no professor record |
| `"Department head profile not found"` | User has department_head role but no record |
| `"Dean profile not found"` | User has dean role but no dean record |
| `"You don't teach this course"` | Professor accessing course they don't teach |

### Enum Validation Errors

| Error | When It Occurs |
|-------|----------------|
| `422` | Invalid enum value for semester, grade, status, exam_type, day_of_week, or role |

Example:
```json
{
  "detail": [
    {
      "loc": ["body", "grade"],
      "msg": "value is not a valid enumeration member",
      "type": "type_error.enum"
    }
  ]
}
```
