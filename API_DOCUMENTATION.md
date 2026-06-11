# Smart University Assistant - API Documentation

**Base URL:** `http://localhost:8000`
**API Version:** 1.0.0
**Authentication:** JWT Bearer Token (OAuth2)

---

## Table of Contents

1. [General Information](#1-general-information)
2. [Authentication](#2-authentication-apiauth)
3. [Chat (AI Assistant)](#3-chat-ai-assistant-apichat)
4. [Students (Personal Academic Data)](#4-students-personal-academic-data-apistudents)
5. [Courses](#5-courses-apicourses)
6. [Departments](#6-departments-apidepartments)
7. [Schedules](#7-schedules-apischedules)
8. [Exams](#8-exams-apiexams)
9. [Announcements](#9-announcements-apiannouncements)
10. [Campus Locations](#10-campus-locations-apicampus-locations)
11. [FAQs](#11-faqs-apifaqs)
12. [Financial](#12-financial-apifinancial)
13. [RAG Document Management](#13-rag-document-management-apirag)
14. [Voice](#14-voice-apivoice)
15. [Admin Dashboard](#15-admin-dashboard-apiadmin)
16. [App / Health](#16-app--health)
17. [Error Reference](#17-error-reference)

---

## 1. General Information

### Authentication Model

The API uses **JWT Bearer tokens**. After login, include the token in all authenticated requests:

```
Authorization: Bearer <access_token>
```

### Roles

| Role | Description |
|------|-------------|
| `student` | Authenticated student. Can access personal academic data, chat with the AI, and view public data. |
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

## 2. Authentication (`/api/auth`)

Handles user login, registration, RFID authentication (for hardware kiosk), and current user retrieval.

---

### POST `/api/auth/login`

**Purpose:** Authenticate a user (student or admin) with email and password. Returns a JWT token for subsequent API calls.

**Auth Required:** No

**Content-Type:** `application/x-www-form-urlencoded` (OAuth2 form)

**Request Body (form fields):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `username` | string | Yes | User's email address |
| `password` | string | Yes | User's password |

**Success Response: `200 OK`**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "role": "student"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `401` | `"Invalid credentials"` | Wrong email or password |
| `401` | `"User not found or inactive"` | Account is deactivated |
| `422` | Validation error | Missing or invalid fields |

---

### POST `/api/auth/register`

**Purpose:** Register a new user account. Only admins can create new accounts (both student and admin).

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "email": "student@iul.edu.lb",
  "password": "securepassword123",
  "role": "student",
  "first_name": "Mostafa",
  "last_name": "Hussein",
  "student_number": "88374",
  "department_id": 1,
  "rfid_tag": "AB:CD:EF:12"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `email` | string (email) | Yes | - | Valid email address |
| `password` | string | Yes | - | Account password |
| `role` | string | No | `"student"` | `"student"` or `"admin"` |
| `first_name` | string | No | `null` | Student's first name (required for student role) |
| `last_name` | string | No | `null` | Student's last name (required for student role) |
| `student_number` | string | No | `null` | University student number |
| `department_id` | integer | No | `null` | FK to departments table |
| `rfid_tag` | string | No | `null` | RFID UID for hardware kiosk auth |

**Success Response: `200 OK`**

```json
{
  "id": 6,
  "email": "student@iul.edu.lb",
  "role": "student",
  "is_active": true,
  "rfid_tag": "AB:CD:EF:12"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `403` | `"Admin access required"` | Non-admin trying to register users |
| `409` | `"Email already registered."` | Duplicate email |
| `409` | `"Student number already exists."` | Duplicate student number |
| `409` | `"RFID tag already in use."` | Duplicate RFID tag |
| `422` | Validation error | Invalid email format, missing fields |

---

### POST `/api/auth/rfid`

**Purpose:** Authenticate a student via RFID tag scan from the hardware kiosk. Returns a short-lived JWT token.

**Auth Required:** No

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "rfid_tag": "AB:CD:EF:12"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `rfid_tag` | string | Yes | The RFID UID read from the student's card |

**Success Response: `200 OK`**

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "role": "student"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `401` | `"Invalid credentials"` | No user found with that RFID tag |
| `422` | Validation error | Missing rfid_tag |

---

### GET `/api/auth/me`

**Purpose:** Get the currently authenticated user's profile information. Useful for verifying the token is valid and retrieving user details after login.

**Auth Required:** Any authenticated user

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "email": "admin@iul.edu.lb",
  "role": "admin",
  "is_active": true,
  "rfid_tag": null
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `401` | `"Invalid token payload"` | Malformed or expired token |
| `401` | `"User not found or inactive"` | User deleted or deactivated |

---

## 3. Chat (AI Assistant) (`/api/chat`)

The core AI conversational interface. Sends messages to the AI assistant which uses OpenAI with function-calling and RAG to provide grounded answers about university data. Supports both authenticated (personalized) and public (anonymous) modes.

---

### POST `/api/chat/`

**Purpose:** Send a message to the AI assistant. If the user is a student, the AI has access to personalized functions (GPA, schedule, degree progress, etc.). Maintains conversation history via session IDs.

**Auth Required:** Any authenticated user

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "message": "What is my current GPA?",
  "session_id": "abc-123-def"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `message` | string | Yes | - | The user's message to the AI |
| `session_id` | string | No | `null` | Conversation session ID. If `null`, a new session is created. Pass the returned `session_id` to continue the same conversation. |

**Success Response: `200 OK`**

```json
{
  "response": "Your current GPA is 3.45 based on 78 credits completed out of 82 attempted.",
  "session_id": "abc-123-def",
  "sources": [
    {
      "document": "grading_policy.md",
      "relevance_score": 0.89
    }
  ],
  "function_calls_executed": 1,
  "processing_time_ms": 2340.5
}
```

| Field | Type | Description |
|-------|------|-------------|
| `response` | string | The AI-generated response text |
| `session_id` | string | Session ID for continuing this conversation |
| `sources` | array | RAG documents referenced in generating the answer |
| `sources[].document` | string | Source document name |
| `sources[].relevance_score` | float | Cosine similarity score (0-1) |
| `function_calls_executed` | integer | Number of backend function calls the AI made |
| `processing_time_ms` | float | Total processing time in milliseconds |

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `401` | `"Invalid token payload"` | Invalid/expired JWT |
| `500` | `"An unexpected error occurred..."` | OpenAI API failure or internal error |

---

### POST `/api/chat/public`

**Purpose:** Public chat endpoint for unauthenticated users (including the hardware kiosk in unauthenticated mode). Only public university functions are available (courses, locations, FAQs, etc.) - no personal student data.

**Auth Required:** No

**Content-Type:** `application/json`

**Request Body:** Same as `POST /api/chat/`

```json
{
  "message": "What courses does the CCE department offer?",
  "session_id": null
}
```

**Success Response: `200 OK`** Same schema as `POST /api/chat/`

---

### GET `/api/chat/sessions`

**Purpose:** List all chat sessions for the current user. Used to show conversation history in the UI sidebar.

**Auth Required:** Any authenticated user

**Success Response: `200 OK`**

```json
[
  {
    "session_id": "abc-123-def",
    "message_count": 12,
    "last_message_at": "2026-04-10T14:30:00"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `session_id` | string | Unique session identifier |
| `message_count` | integer | Total messages in this session |
| `last_message_at` | datetime | Timestamp of the last message |

---

### GET `/api/chat/sessions/{session_id}`

**Purpose:** Retrieve all messages in a specific chat session. Used to load conversation history when a user clicks on a past conversation.

**Auth Required:** Any authenticated user

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `session_id` | string | The session ID to retrieve |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "role": "user",
    "content": "What is my GPA?",
    "created_at": "2026-04-10T14:25:00"
  },
  {
    "id": 2,
    "role": "assistant",
    "content": "Your current GPA is 3.45...",
    "created_at": "2026-04-10T14:25:03"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Message ID |
| `role` | string | `"user"` or `"assistant"` |
| `content` | string | Message text |
| `created_at` | datetime | Timestamp |

---

### DELETE `/api/chat/sessions/{session_id}`

**Purpose:** Delete a chat session and all its messages. Used for clearing conversation history.

**Auth Required:** Any authenticated user

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `session_id` | string | The session ID to delete |

**Success Response: `200 OK`**

```json
{
  "message": "Session deleted"
}
```

---

## 4. Students (Personal Academic Data) (`/api/students`)

Endpoints for authenticated students to access their personal academic information. All endpoints require student authentication (JWT token from a student account).

---

### GET `/api/students/me/profile`

**Purpose:** Get the authenticated student's profile information including name, department, degree plan, and enrollment year.

**Auth Required:** Student

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "user_id": 2,
  "student_number": "88374",
  "first_name": "Mostafa",
  "last_name": "Hussein",
  "department_id": 1,
  "department_name": "Computer & Communications Engineering",
  "degree_plan_id": 1,
  "enrollment_year": 2021
}
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Student record PK (used internally by the AI agent) |
| `user_id` | integer | Associated user account ID |
| `student_number` | string | University student number |
| `first_name` | string | First name |
| `last_name` | string | Last name |
| `department_id` | integer | Department FK |
| `department_name` | string | Department name (resolved) |
| `degree_plan_id` | integer | Assigned degree plan FK |
| `enrollment_year` | integer | Year of enrollment |

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `401` | `"Invalid token payload"` | Invalid/expired JWT |
| `403` | `"Student access required"` | Non-student user (admin) |
| `401` | `"Student profile not found"` | User has student role but no student record |

---

### GET `/api/students/me/courses`

**Purpose:** Get the student's enrolled courses, optionally filtered by semester. Shows course codes, names, grades, and enrollment status.

**Auth Required:** Student

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `semester` | string | No | Filter by semester (e.g., `"Spring 2026"`) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "course_id": 5,
    "course_code": "CCE301",
    "course_name": "Digital Signal Processing",
    "credits": 3,
    "semester": "Spring 2026",
    "grade": null,
    "status": "enrolled"
  },
  {
    "id": 2,
    "course_id": 3,
    "course_code": "CCE201",
    "course_name": "Data Structures",
    "credits": 3,
    "semester": "Fall 2025",
    "grade": "A",
    "status": "completed"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Enrollment record ID |
| `course_id` | integer | Course FK |
| `course_code` | string | Course code (e.g., `"CCE301"`) |
| `course_name` | string | Course name |
| `credits` | integer | Credit hours |
| `semester` | string | Semester (e.g., `"Spring 2026"`) |
| `grade` | string or null | Letter grade (`"A"`, `"B+"`, etc.) or `null` if not yet graded |
| `status` | string | `"enrolled"`, `"completed"`, `"dropped"`, `"failed"` |

---

### GET `/api/students/me/gpa`

**Purpose:** Calculate and return the student's current GPA, total credits earned, and total credits attempted.

**Auth Required:** Student

**Success Response: `200 OK`**

```json
{
  "gpa": 3.45,
  "total_credits_earned": 78,
  "total_credits_attempted": 82
}
```

| Field | Type | Description |
|-------|------|-------------|
| `gpa` | float | Cumulative GPA on a 4.0 scale |
| `total_credits_earned` | integer | Credits with passing grades |
| `total_credits_attempted` | integer | All credits including failed courses |

---

### GET `/api/students/me/degree-progress`

**Purpose:** Get the student's degree completion progress including completion percentage and list of remaining courses needed to graduate.

**Auth Required:** Student

**Success Response: `200 OK`**

```json
{
  "degree_plan_name": "CCE Bachelor's Degree Plan",
  "total_credits_required": 160,
  "credits_completed": 78,
  "completion_percentage": 48.75,
  "remaining_courses": [
    {
      "course_id": 10,
      "course_code": "CCE401",
      "course_name": "Computer Networks",
      "credits": 3,
      "is_elective": false
    }
  ]
}
```

| Field | Type | Description |
|-------|------|-------------|
| `degree_plan_name` | string | Name of the degree plan |
| `total_credits_required` | integer | Total credits needed for graduation |
| `credits_completed` | integer | Credits completed so far |
| `completion_percentage` | float | Percentage of degree completed |
| `remaining_courses` | array | Courses still needed |
| `remaining_courses[].course_id` | integer | Course FK |
| `remaining_courses[].course_code` | string | Course code |
| `remaining_courses[].course_name` | string | Course name |
| `remaining_courses[].credits` | integer | Credit hours |
| `remaining_courses[].is_elective` | boolean | Whether it's an elective course |

---

### GET `/api/students/me/financial`

**Purpose:** Get the student's financial summary including total tuition due, amounts paid, remaining balance, and individual financial records per semester.

**Auth Required:** Student

**Success Response: `200 OK`**

```json
{
  "total_due": 15000.00,
  "total_paid": 10000.00,
  "balance": 5000.00,
  "records": [
    {
      "id": 1,
      "student_id": 1,
      "semester": "Spring 2026",
      "total_amount": 5000.00,
      "paid_amount": 3000.00,
      "due_date": "2026-02-15",
      "status": "partial",
      "payment_date": "2026-02-10T00:00:00"
    }
  ]
}
```

| Field | Type | Description |
|-------|------|-------------|
| `total_due` | float | Total amount due across all semesters |
| `total_paid` | float | Total amount paid |
| `balance` | float | Outstanding balance (total_due - total_paid) |
| `records` | array | Individual financial records |
| `records[].id` | integer | Record ID |
| `records[].student_id` | integer | Student FK |
| `records[].semester` | string | Semester |
| `records[].total_amount` | float | Amount due for this semester |
| `records[].paid_amount` | float | Amount paid for this semester |
| `records[].due_date` | date or null | Payment due date |
| `records[].status` | string | `"paid"`, `"partial"`, `"unpaid"` |
| `records[].payment_date` | datetime or null | Date of last payment |

---

### GET `/api/students/me/schedule`

**Purpose:** Get the student's class schedule for a specific semester, showing day/time/room for each enrolled course.

**Auth Required:** Student

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `semester` | string | **Yes** | Semester to get schedule for (e.g., `"Spring 2026"`) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "course_code": "CCE301",
    "course_name": "Digital Signal Processing",
    "instructor": "Dr. Ahmad Khalil",
    "day": "Monday",
    "start_time": "08:00:00",
    "end_time": "09:30:00",
    "room": "301",
    "building": "Engineering Building"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Schedule entry ID |
| `course_code` | string | Course code |
| `course_name` | string | Course name |
| `instructor` | string | Instructor name |
| `day` | string | Day of week (e.g., `"Monday"`) |
| `start_time` | string | Start time (HH:MM:SS) |
| `end_time` | string | End time (HH:MM:SS) |
| `room` | string | Room number |
| `building` | string | Building name |

---

## 5. Courses (`/api/courses`)

Manage and browse the university course catalog. Public GET endpoints are accessible without authentication. Create/update/delete require admin access.

---

### GET `/api/courses/`

**Purpose:** List all courses in the university catalog with optional filtering by department and semester. Includes prerequisite information.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `department_id` | integer | No | `null` | Filter by department |
| `semester` | string | No | `null` | Filter by semester offered |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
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
    "prerequisites": [
      {
        "id": 1,
        "course_id": 1,
        "prerequisite_course_id": 3,
        "prerequisite_code": "CCE101",
        "prerequisite_name": "Introduction to Programming"
      }
    ]
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Course PK |
| `code` | string | Course code (e.g., `"CCE201"`) |
| `name` | string | Course name |
| `description` | string or null | Course description |
| `credits` | integer | Credit hours |
| `department_id` | integer | Department FK |
| `department_name` | string or null | Department name (resolved) |
| `semester_offered` | string or null | When the course is offered (e.g., `"Fall"`, `"Spring"`, `"Both"`) |
| `is_active` | boolean | Whether the course is currently active |
| `prerequisites` | array | List of prerequisite courses |
| `prerequisites[].id` | integer | Prerequisite record ID |
| `prerequisites[].course_id` | integer | The course that has this prerequisite |
| `prerequisites[].prerequisite_course_id` | integer | The required prerequisite course ID |
| `prerequisites[].prerequisite_code` | string | Prerequisite course code |
| `prerequisites[].prerequisite_name` | string | Prerequisite course name |

---

### GET `/api/courses/{course_id}`

**Purpose:** Get detailed information about a single course including its prerequisites.

**Auth Required:** No

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `course_id` | integer | Course ID |

**Success Response: `200 OK`** Same schema as a single item from `GET /api/courses/`

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `404` | `"Resource not found"` | Course ID does not exist |

---

### POST `/api/courses/`

**Purpose:** Create a new course in the catalog.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "code": "CCE501",
  "name": "Machine Learning",
  "description": "Introduction to machine learning concepts...",
  "credits": 3,
  "department_id": 1,
  "semester_offered": "Spring"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `code` | string | Yes | - | Unique course code |
| `name` | string | Yes | - | Course name |
| `description` | string | No | `null` | Course description |
| `credits` | integer | Yes | - | Credit hours |
| `department_id` | integer | Yes | - | Department FK |
| `semester_offered` | string | No | `null` | When offered |

**Success Response: `200 OK`** Returns `CourseRead` (without prerequisites since it's newly created)

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `400` | `"Department does not exist."` | Invalid department_id |
| `403` | `"Admin access required"` | Non-admin user |
| `409` | `"A record with that value already exists."` | Duplicate course code |

---

### PUT `/api/courses/{course_id}`

**Purpose:** Update an existing course's details. Only provided fields are updated.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body (all fields optional):**

```json
{
  "name": "Advanced Machine Learning",
  "credits": 4,
  "is_active": false
}
```

| Field | Type | Description |
|-------|------|-------------|
| `code` | string | Course code |
| `name` | string | Course name |
| `description` | string | Course description |
| `credits` | integer | Credit hours |
| `department_id` | integer | Department FK |
| `semester_offered` | string | When offered |
| `is_active` | boolean | Active status |

**Success Response: `200 OK`** Returns updated `CourseRead`

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `404` | `"Resource not found"` | Course ID does not exist |
| `403` | `"Admin access required"` | Non-admin user |

---

### DELETE `/api/courses/{course_id}`

**Purpose:** Delete a course from the catalog.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Course deleted"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `404` | `"Resource not found"` | Course ID does not exist |
| `403` | `"Admin access required"` | Non-admin user |

---

### POST `/api/courses/prerequisites`

**Purpose:** Add a prerequisite relationship between two courses.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "course_id": 5,
  "prerequisite_course_id": 3
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `course_id` | integer | Yes | The course that requires the prerequisite |
| `prerequisite_course_id` | integer | Yes | The required prerequisite course |

**Success Response: `200 OK`**

```json
{
  "id": 1,
  "message": "Prerequisite added"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `400` | `"Course does not exist."` | Invalid course_id or prerequisite_course_id |
| `403` | `"Admin access required"` | Non-admin user |
| `409` | `"A record with that value already exists."` | Duplicate prerequisite relationship |

---

### DELETE `/api/courses/prerequisites/{prerequisite_id}`

**Purpose:** Remove a prerequisite relationship.

**Auth Required:** Admin

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `prerequisite_id` | integer | Prerequisite record ID |

**Success Response: `200 OK`**

```json
{
  "message": "Prerequisite removed"
}
```

---

## 6. Departments (`/api/departments`)

Manage university departments. Public GET endpoints for browsing; admin-only for creation/modification.

---

### GET `/api/departments/`

**Purpose:** List all university departments.

**Auth Required:** No

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "name": "Computer & Communications Engineering",
    "code": "CCE",
    "description": "The CCE department focuses on...",
    "head_of_department": "Dr. Rabih Wazneh",
    "building": "Engineering Building",
    "contact_email": "cce@iul.edu.lb",
    "contact_phone": "+961-1-123456"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Department PK |
| `name` | string | Full department name |
| `code` | string | Short code (e.g., `"CCE"`) |
| `description` | string or null | Department description |
| `head_of_department` | string or null | Name of department head |
| `building` | string or null | Building location |
| `contact_email` | string or null | Contact email |
| `contact_phone` | string or null | Contact phone number |

---

### GET `/api/departments/{department_id}`

**Purpose:** Get a single department's details.

**Auth Required:** No

**Success Response: `200 OK`** Single `DepartmentRead` object

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `404` | `"Resource not found"` | Department not found |

---

### POST `/api/departments/`

**Purpose:** Create a new department.

**Auth Required:** Admin

**Request Body:**

```json
{
  "name": "Electrical Engineering",
  "code": "EE",
  "description": "The EE department...",
  "head_of_department": "Dr. John Doe",
  "building": "Engineering Building",
  "contact_email": "ee@iul.edu.lb",
  "contact_phone": "+961-1-654321"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Department name |
| `code` | string | Yes | Short code |
| `description` | string | No | Description |
| `head_of_department` | string | No | Department head name |
| `building` | string | No | Building location |
| `contact_email` | string | No | Contact email |
| `contact_phone` | string | No | Contact phone |

**Success Response: `200 OK`** Returns `DepartmentRead`

---

### PUT `/api/departments/{department_id}`

**Purpose:** Update a department. Only provided fields are updated.

**Auth Required:** Admin

**Request Body:** Same fields as create, all optional.

**Success Response: `200 OK`** Returns updated `DepartmentRead`

---

### DELETE `/api/departments/{department_id}`

**Purpose:** Delete a department.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Department deleted"
}
```

---

## 7. Schedules (`/api/schedules`)

Manage class schedules (weekly timetable entries). Public GET for browsing; admin-only for modifications.

---

### GET `/api/schedules/`

**Purpose:** List class schedules with optional filtering. Used to display the university timetable.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `course_id` | integer | No | `null` | Filter by course |
| `semester` | string | No | `null` | Filter by semester (e.g., `"Spring 2026"`) |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "course_id": 5,
    "course_code": "CCE301",
    "course_name": "Digital Signal Processing",
    "semester": "Spring 2026",
    "instructor_name": "Dr. Ahmad Khalil",
    "day_of_week": "Monday",
    "start_time": "08:00:00",
    "end_time": "09:30:00",
    "room": "301",
    "building": "Engineering Building"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Schedule entry PK |
| `course_id` | integer | Course FK |
| `course_code` | string or null | Course code (resolved) |
| `course_name` | string or null | Course name (resolved) |
| `semester` | string | Semester (e.g., `"Spring 2026"`) |
| `instructor_name` | string or null | Instructor name |
| `day_of_week` | string | Day of week (e.g., `"Monday"`) |
| `start_time` | string | Start time (HH:MM:SS) |
| `end_time` | string | End time (HH:MM:SS) |
| `room` | string or null | Room number |
| `building` | string or null | Building name |

---

### POST `/api/schedules/`

**Purpose:** Create a new schedule entry.

**Auth Required:** Admin

**Request Body:**

```json
{
  "course_id": 5,
  "semester": "Spring 2026",
  "instructor_name": "Dr. Ahmad Khalil",
  "day_of_week": "Monday",
  "start_time": "08:00",
  "end_time": "09:30",
  "room": "301",
  "building": "Engineering Building"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `course_id` | integer | Yes | Course FK |
| `semester` | string | Yes | Semester |
| `instructor_name` | string | No | Instructor name |
| `day_of_week` | string | Yes | Day of week |
| `start_time` | string | Yes | Start time |
| `end_time` | string | Yes | End time |
| `room` | string | No | Room number |
| `building` | string | No | Building name |

**Success Response: `200 OK`** Returns `ScheduleRead`

---

### PUT `/api/schedules/{schedule_id}`

**Purpose:** Update a schedule entry. Only provided fields are updated.

**Auth Required:** Admin

**Request Body:** Same fields as create (except `course_id` and `semester`), all optional.

**Success Response: `200 OK`** Returns updated `ScheduleRead`

---

### DELETE `/api/schedules/{schedule_id}`

**Purpose:** Delete a schedule entry.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Schedule deleted"
}
```

---

## 8. Exams (`/api/exams`)

Manage exam schedules. Public GET for browsing; admin-only for creation/deletion.

---

### GET `/api/exams/`

**Purpose:** List exam schedules with optional filtering by course or semester.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `course_id` | integer | No | `null` | Filter by course |
| `semester` | string | No | `null` | Filter by semester |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "course_id": 5,
    "course_code": "CCE301",
    "course_name": "Digital Signal Processing",
    "semester": "Spring 2026",
    "exam_type": "midterm",
    "exam_date": "2026-03-15",
    "start_time": "09:00:00",
    "end_time": "11:00:00",
    "location": "Hall A"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Exam PK |
| `course_id` | integer | Course FK |
| `course_code` | string or null | Course code (resolved) |
| `course_name` | string or null | Course name (resolved) |
| `semester` | string | Semester |
| `exam_type` | string | Type: `"midterm"`, `"final"`, `"quiz"`, etc. |
| `exam_date` | string | Date (YYYY-MM-DD) |
| `start_time` | string | Start time (HH:MM:SS) |
| `end_time` | string | End time (HH:MM:SS) |
| `location` | string or null | Exam location |

---

### POST `/api/exams/`

**Purpose:** Create a new exam entry.

**Auth Required:** Admin

**Request Body:**

```json
{
  "course_id": 5,
  "semester": "Spring 2026",
  "exam_type": "final",
  "exam_date": "2026-06-20",
  "start_time": "09:00",
  "end_time": "12:00",
  "location": "Hall B"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `course_id` | integer | Yes | Course FK |
| `semester` | string | Yes | Semester |
| `exam_type` | string | Yes | Exam type |
| `exam_date` | string | Yes | Date (YYYY-MM-DD) |
| `start_time` | string | Yes | Start time |
| `end_time` | string | Yes | End time |
| `location` | string | No | Location |

**Success Response: `200 OK`** Returns `ExamRead`

---

### DELETE `/api/exams/{exam_id}`

**Purpose:** Delete an exam entry.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Exam deleted"
}
```

---

## 9. Announcements (`/api/announcements`)

Manage university announcements. Public GET for active announcements; admin-only for creation/modification.

---

### GET `/api/announcements/`

**Purpose:** List university announcements. By default only returns active (non-expired) announcements.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `active_only` | boolean | No | `true` | If `true`, only return active announcements |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "title": "Spring 2026 Registration Open",
    "content": "Registration for Spring 2026 is now open...",
    "department_id": null,
    "priority": "high",
    "is_active": true,
    "created_at": "2026-01-15T10:00:00",
    "expires_at": "2026-02-15T23:59:59"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Announcement PK |
| `title` | string | Announcement title |
| `content` | string | Full announcement text |
| `department_id` | integer or null | Department FK (null = university-wide) |
| `priority` | string | `"low"`, `"medium"`, `"high"` |
| `is_active` | boolean | Whether currently active |
| `created_at` | datetime | Creation timestamp |
| `expires_at` | datetime or null | Expiration datetime |

---

### POST `/api/announcements/`

**Purpose:** Create a new announcement.

**Auth Required:** Admin

**Request Body:**

```json
{
  "title": "Campus Closure Notice",
  "content": "The campus will be closed on...",
  "department_id": null,
  "priority": "high",
  "expires_at": "2026-05-01T23:59:59"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `title` | string | Yes | - | Announcement title |
| `content` | string | Yes | - | Full content |
| `department_id` | integer | No | `null` | Department FK (null = university-wide) |
| `priority` | string | No | `"medium"` | Priority level |
| `expires_at` | datetime | No | `null` | Expiration datetime (ISO 8601) |

**Success Response: `200 OK`** Returns `AnnouncementRead`

---

### PUT `/api/announcements/{announcement_id}`

**Purpose:** Update an announcement. Only provided fields are updated.

**Auth Required:** Admin

**Request Body (all fields optional):**

```json
{
  "title": "Updated Title",
  "is_active": false
}
```

| Field | Type | Description |
|-------|------|-------------|
| `title` | string | Announcement title |
| `content` | string | Full content |
| `department_id` | integer | Department FK |
| `priority` | string | Priority level |
| `is_active` | boolean | Active status |
| `expires_at` | datetime | Expiration datetime |

**Success Response: `200 OK`** Returns updated `AnnouncementRead`

---

### DELETE `/api/announcements/{announcement_id}`

**Purpose:** Delete an announcement.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Announcement deleted"
}
```

---

## 10. Campus Locations (`/api/campus-locations`)

Manage campus building and location directory. Public GET for browsing; admin-only for modifications.

---

### GET `/api/campus-locations/`

**Purpose:** List campus locations (buildings, offices, labs, etc.) with optional filtering by type.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `location_type` | string | No | `null` | Filter by type (e.g., `"building"`, `"office"`, `"lab"`, `"library"`) |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "name": "Engineering Building",
    "building": "Main Campus",
    "floor": "3rd Floor",
    "room_number": "301",
    "location_type": "building",
    "description": "Houses all engineering department offices and labs",
    "directions_text": "Enter from the main gate, turn right..."
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Location PK |
| `name` | string | Location name |
| `building` | string or null | Building name |
| `floor` | string or null | Floor |
| `room_number` | string or null | Room number |
| `location_type` | string | Type (e.g., `"building"`, `"office"`, `"lab"`, `"library"`, `"cafeteria"`) |
| `description` | string or null | Description |
| `directions_text` | string or null | Human-readable directions |

---

### POST `/api/campus-locations/`

**Purpose:** Create a new campus location entry.

**Auth Required:** Admin

**Request Body:**

```json
{
  "name": "Computer Lab A",
  "building": "Engineering Building",
  "floor": "2nd Floor",
  "room_number": "205",
  "location_type": "lab",
  "description": "Main CCE computer lab with 30 workstations",
  "directions_text": "Engineering Building, 2nd floor, turn left"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Location name |
| `building` | string | No | Building name |
| `floor` | string | No | Floor |
| `room_number` | string | No | Room number |
| `location_type` | string | Yes | Type |
| `description` | string | No | Description |
| `directions_text` | string | No | Directions |

**Success Response: `200 OK`** Returns `CampusLocationRead`

---

### PUT `/api/campus-locations/{location_id}`

**Purpose:** Update a campus location. Only provided fields are updated.

**Auth Required:** Admin

**Request Body:** Same fields as create, all optional.

**Success Response: `200 OK`** Returns updated `CampusLocationRead`

---

### DELETE `/api/campus-locations/{location_id}`

**Purpose:** Delete a campus location.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "Campus location deleted"
}
```

---

## 11. FAQs (`/api/faqs`)

Manage frequently asked questions. Public GET for browsing; admin-only for modifications. The AI assistant also queries FAQs via its function-calling tools.

---

### GET `/api/faqs/`

**Purpose:** List FAQs with optional filtering by category.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `category` | string | No | `null` | Filter by category (e.g., `"admissions"`, `"financial"`, `"academic"`) |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "question": "How do I request a transcript?",
    "answer": "Visit the registrar's office with your student ID...",
    "category": "administrative",
    "is_active": true
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | FAQ PK |
| `question` | string | The question |
| `answer` | string | The answer |
| `category` | string | Category tag |
| `is_active` | boolean | Whether currently visible |

---

### POST `/api/faqs/`

**Purpose:** Create a new FAQ entry.

**Auth Required:** Admin

**Request Body:**

```json
{
  "question": "What are the library hours?",
  "answer": "The library is open from 8 AM to 8 PM...",
  "category": "student_services"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `question` | string | Yes | The question |
| `answer` | string | Yes | The answer |
| `category` | string | Yes | Category tag |

**Success Response: `200 OK`** Returns `FAQRead`

---

### PUT `/api/faqs/{faq_id}`

**Purpose:** Update a FAQ entry. Only provided fields are updated.

**Auth Required:** Admin

**Request Body (all fields optional):**

```json
{
  "answer": "Updated answer text...",
  "is_active": false
}
```

| Field | Type | Description |
|-------|------|-------------|
| `question` | string | The question |
| `answer` | string | The answer |
| `category` | string | Category |
| `is_active` | boolean | Active status |

**Success Response: `200 OK`** Returns updated `FAQRead`

---

### DELETE `/api/faqs/{faq_id}`

**Purpose:** Delete a FAQ entry.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "message": "FAQ deleted"
}
```

---

## 12. Financial (`/api/financial`)

Manage tuition fee structures. Public GET for fee information; admin-only for creation.

---

### GET `/api/financial/tuition`

**Purpose:** List tuition fee structures, optionally filtered by department. Used to display fee information publicly.

**Auth Required:** No

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `department_id` | integer | No | Filter by department |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "department_id": 1,
    "academic_year": "2025-2026",
    "per_credit_fee": 150.00,
    "registration_fee": 500.00,
    "description": "CCE tuition for 2025-2026 academic year"
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Fee record PK |
| `department_id` | integer | Department FK |
| `academic_year` | string | Academic year (e.g., `"2025-2026"`) |
| `per_credit_fee` | float | Fee per credit hour |
| `registration_fee` | float | Fixed registration fee |
| `description` | string or null | Description |

---

### POST `/api/financial/tuition`

**Purpose:** Create a new tuition fee structure.

**Auth Required:** Admin

**Request Body:**

```json
{
  "department_id": 1,
  "academic_year": "2026-2027",
  "per_credit_fee": 160.00,
  "registration_fee": 500.00,
  "description": "Updated CCE tuition"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `department_id` | integer | Yes | - | Department FK |
| `academic_year` | string | Yes | - | Academic year |
| `per_credit_fee` | float | Yes | - | Per credit fee |
| `registration_fee` | float | No | `0` | Registration fee |
| `description` | string | No | `null` | Description |

**Success Response: `200 OK`** Returns `TuitionFeeRead`

---

## 13. RAG Document Management (`/api/rag`)

Manage the Retrieval-Augmented Generation knowledge base. Used to ingest university documents (policies, handbooks, procedures) that the AI uses to answer questions. **All endpoints require admin access.**

---

### POST `/api/rag/ingest`

**Purpose:** Ingest a text document into the RAG pipeline. The text is chunked, embedded via OpenAI, and stored in pgvector for semantic search.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "content": "The university grading policy states that...",
  "source": "grading_policy.md",
  "metadata": {
    "category": "academic_policies",
    "department": "general"
  }
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `content` | string | Yes | - | Full text content to ingest |
| `source` | string | Yes | - | Source document identifier (used for grouping/deletion) |
| `metadata` | object | No | `{}` | Additional metadata tags stored with each chunk |

**Success Response: `200 OK`**

```json
{
  "chunks_created": 12,
  "source": "grading_policy.md"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `chunks_created` | integer | Number of text chunks created and embedded |
| `source` | string | Source document name |

---

### POST `/api/rag/ingest/file`

**Purpose:** Upload a file (text or PDF) to ingest into the RAG pipeline. PDFs are automatically parsed; text files must be valid UTF-8.

**Auth Required:** Admin

**Content-Type:** `multipart/form-data`

**Request Body (form):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `file` | file | Yes | The file to upload (.txt, .md, .pdf, etc.) |
| `source` | string | No | Custom source name (defaults to filename) |

**Success Response: `200 OK`**

```json
{
  "chunks_created": 25,
  "source": "student_handbook.pdf"
}
```

**Error Responses:**

| Status | Detail | Cause |
|--------|--------|-------|
| `400` | `"Uploaded file is empty."` | Empty file |
| `400` | `"Failed to parse PDF file. The file may be corrupted or password-protected."` | Invalid PDF |
| `400` | `"File is not valid UTF-8 text. For binary files, use PDF format."` | Non-UTF-8 text file |
| `400` | `"No text content could be extracted from the file."` | File has no extractable text |
| `403` | `"Admin access required"` | Non-admin user |

---

### POST `/api/rag/search`

**Purpose:** Perform a semantic similarity search against the RAG knowledge base. Useful for testing document retrieval quality.

**Auth Required:** Admin

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "query": "What is the grading policy?",
  "top_k": 5
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `query` | string | Yes | - | Search query text |
| `top_k` | integer | No | `5` | Number of results to return |

**Success Response: `200 OK`**

```json
[
  {
    "content": "The grading system uses a 4.0 GPA scale...",
    "source": "grading_policy.md",
    "score": 0.92,
    "metadata": {
      "category": "academic_policies"
    }
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `content` | string | The matched text chunk |
| `source` | string | Source document name |
| `score` | float | Cosine similarity score (0-1, higher = more relevant) |
| `metadata` | object | Metadata attached to this chunk |

---

### DELETE `/api/rag/documents/{source}`

**Purpose:** Delete all chunks belonging to a specific source document. Used when a document needs to be re-ingested or removed.

**Auth Required:** Admin

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `source` | string | Source document identifier (e.g., `"grading_policy.md"`) |

**Success Response: `200 OK`**

```json
{
  "message": "Deleted 12 chunks from 'grading_policy.md'"
}
```

---

## 14. Voice (`/api/voice`)

Voice interaction endpoints for the hardware robot (ESP32 kiosk) and web-based voice features. Handles speech-to-text, text-to-speech, and full voice chat pipelines.

---

### POST `/api/voice/chat`

**Purpose:** Full voice chat pipeline: receives an audio file, transcribes it (STT), processes through the AI chat, converts the response to audio (TTS), and returns the audio response. For authenticated users with student access to personal data.

**Auth Required:** Any authenticated user

**Content-Type:** `multipart/form-data`

**Request Body (form):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `audio` | file | Yes | Audio file (WAV, MP3, etc.) |
| `session_id` | string | No | Conversation session ID |

**Success Response: `200 OK`**

- **Content-Type:** `audio/mpeg`
- **Body:** Raw audio bytes (MP3)
- **Response Headers:**

| Header | Description |
|--------|-------------|
| `X-Session-Id` | The conversation session ID |
| `X-Transcription` | The transcribed text from the audio input |

---

### POST `/api/voice/chat/public`

**Purpose:** Public voice chat pipeline (no authentication). Only public university functions available. Used by the hardware kiosk in unauthenticated mode.

**Auth Required:** No

**Content-Type:** `multipart/form-data`

**Request Body:** Same as `POST /api/voice/chat`

**Success Response:** Same as `POST /api/voice/chat`

---

### POST `/api/voice/stt`

**Purpose:** Speech-to-text only. Transcribes an audio file to text using OpenAI Whisper. Does not process through the chat AI.

**Auth Required:** Any authenticated user

**Content-Type:** `multipart/form-data`

**Request Body (form):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `audio` | file | Yes | Audio file to transcribe |

**Success Response: `200 OK`**

```json
{
  "text": "What courses does the engineering department offer?"
}
```

---

### POST `/api/voice/tts`

**Purpose:** Text-to-speech only. Converts text to audio using OpenAI TTS. Returns raw audio bytes.

**Auth Required:** Any authenticated user

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "text": "Your GPA is 3.45",
  "voice": "alloy"
}
```

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `text` | string | Yes | - | Text to convert to speech |
| `voice` | string | No | `"alloy"` | OpenAI TTS voice (`"alloy"`, `"echo"`, `"fable"`, `"onyx"`, `"nova"`, `"shimmer"`) |

**Success Response: `200 OK`**

- **Content-Type:** `audio/mpeg`
- **Body:** Raw audio bytes (MP3)

---

## 15. Admin Dashboard (`/api/admin`)

Admin-only endpoints for dashboard statistics and user management.

---

### GET `/api/admin/stats`

**Purpose:** Get high-level statistics for the admin dashboard: total students, courses, departments, conversations, and active announcements.

**Auth Required:** Admin

**Success Response: `200 OK`**

```json
{
  "total_students": 150,
  "total_courses": 45,
  "total_departments": 5,
  "total_conversations": 1230,
  "active_announcements": 3
}
```

| Field | Type | Description |
|-------|------|-------------|
| `total_students` | integer | Total registered students |
| `total_courses` | integer | Total courses in catalog |
| `total_departments` | integer | Total departments |
| `total_conversations` | integer | Total chat conversations |
| `active_announcements` | integer | Currently active announcements |

---

### GET `/api/admin/users`

**Purpose:** List all user accounts with optional filtering by role. Used for user management in the admin panel.

**Auth Required:** Admin

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `role` | string | No | `null` | Filter by role (`"student"`, `"admin"`) |
| `skip` | integer | No | `0` | Pagination offset |
| `limit` | integer | No | `50` | Page size (1-100) |

**Success Response: `200 OK`**

```json
[
  {
    "id": 1,
    "email": "admin@iul.edu.lb",
    "role": "admin",
    "is_active": true,
    "rfid_tag": null
  },
  {
    "id": 2,
    "email": "mostafa@iul.edu.lb",
    "role": "student",
    "is_active": true,
    "rfid_tag": "AB:CD:EF:12"
  }
]
```

---

## 16. App / Health

---

### GET `/`

**Purpose:** Root endpoint. Returns API name and version. Used as a basic connectivity check.

**Auth Required:** No

**Success Response: `200 OK`**

```json
{
  "message": "Smart University Assistant API",
  "version": "1.0.0"
}
```

---

### GET `/health`

**Purpose:** Health check endpoint. Returns a healthy status if the API server is running.

**Auth Required:** No

**Success Response: `200 OK`**

```json
{
  "status": "healthy"
}
```

---

## 17. Error Reference

### Standard HTTP Error Codes

| Code | Name | When It Occurs |
|------|------|----------------|
| `400` | Bad Request | Invalid request body, foreign key constraint violation, database constraint violation |
| `401` | Unauthorized | Missing/invalid/expired JWT token, invalid credentials, inactive user |
| `403` | Forbidden | Insufficient role permissions (student trying admin endpoints, admin trying student endpoints) |
| `404` | Not Found | Requested resource (course, department, etc.) does not exist |
| `409` | Conflict | Duplicate unique constraint (email, student number, RFID tag, course code) |
| `422` | Unprocessable Entity | Request validation failure (missing required fields, wrong types, invalid email format) |
| `500` | Internal Server Error | Unexpected server error (OpenAI API failure, database connection issues) |

### Error Response Format

All errors return JSON:

```json
{
  "detail": "Human-readable error description"
}
```

For validation errors (422), FastAPI returns a detailed list:

```json
{
  "detail": [
    {
      "loc": ["body", "email"],
      "msg": "field required",
      "type": "value_error.missing"
    }
  ]
}
```

### Specific Error Messages by Domain

**Authentication:**
- `"Invalid credentials"` - Wrong email/password or unknown RFID
- `"User not found or inactive"` - Account deactivated
- `"Invalid token payload"` - Malformed JWT
- `"Student access required"` - Non-student accessing student endpoints
- `"Admin access required"` - Non-admin accessing admin endpoints
- `"Student profile not found"` - User has student role but no linked student record

**Database Constraints (409):**
- `"Email already registered."` - Duplicate email on registration
- `"Student number already exists."` - Duplicate student number
- `"RFID tag already in use."` - Duplicate RFID tag
- `"A record with that value already exists."` - Other unique constraint violations

**Foreign Key Constraints (400):**
- `"Department does not exist."` - Invalid department_id reference
- `"Course does not exist."` - Invalid course_id reference
- `"Student does not exist."` - Invalid student_id reference
- `"Referenced record does not exist."` - Other FK violations

**File Upload (RAG):**
- `"Uploaded file is empty."` - Empty file uploaded
- `"Failed to parse PDF file. The file may be corrupted or password-protected."` - Bad PDF
- `"File is not valid UTF-8 text. For binary files, use PDF format."` - Binary file that isn't PDF
- `"No text content could be extracted from the file."` - File has no extractable text

---

## Quick Reference: All Endpoints

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `GET` | `/` | None | API info |
| `GET` | `/health` | None | Health check |
| **Authentication** | | | |
| `POST` | `/api/auth/login` | None | Login (email/password) |
| `POST` | `/api/auth/register` | Admin | Register new user |
| `POST` | `/api/auth/rfid` | None | RFID login (hardware kiosk) |
| `GET` | `/api/auth/me` | Any | Get current user |
| **Chat** | | | |
| `POST` | `/api/chat/` | Any | Send message to AI |
| `POST` | `/api/chat/public` | None | Public AI chat |
| `GET` | `/api/chat/sessions` | Any | List chat sessions |
| `GET` | `/api/chat/sessions/{session_id}` | Any | Get session messages |
| `DELETE` | `/api/chat/sessions/{session_id}` | Any | Delete session |
| **Students** | | | |
| `GET` | `/api/students/me/profile` | Student | My profile |
| `GET` | `/api/students/me/courses` | Student | My enrolled courses |
| `GET` | `/api/students/me/gpa` | Student | My GPA |
| `GET` | `/api/students/me/degree-progress` | Student | My degree progress |
| `GET` | `/api/students/me/financial` | Student | My financial summary |
| `GET` | `/api/students/me/schedule` | Student | My class schedule |
| **Courses** | | | |
| `GET` | `/api/courses/` | None | List courses |
| `GET` | `/api/courses/{course_id}` | None | Get course details |
| `POST` | `/api/courses/` | Admin | Create course |
| `PUT` | `/api/courses/{course_id}` | Admin | Update course |
| `DELETE` | `/api/courses/{course_id}` | Admin | Delete course |
| `POST` | `/api/courses/prerequisites` | Admin | Add prerequisite |
| `DELETE` | `/api/courses/prerequisites/{id}` | Admin | Remove prerequisite |
| **Departments** | | | |
| `GET` | `/api/departments/` | None | List departments |
| `GET` | `/api/departments/{department_id}` | None | Get department |
| `POST` | `/api/departments/` | Admin | Create department |
| `PUT` | `/api/departments/{department_id}` | Admin | Update department |
| `DELETE` | `/api/departments/{department_id}` | Admin | Delete department |
| **Schedules** | | | |
| `GET` | `/api/schedules/` | None | List schedules |
| `POST` | `/api/schedules/` | Admin | Create schedule |
| `PUT` | `/api/schedules/{schedule_id}` | Admin | Update schedule |
| `DELETE` | `/api/schedules/{schedule_id}` | Admin | Delete schedule |
| **Exams** | | | |
| `GET` | `/api/exams/` | None | List exams |
| `POST` | `/api/exams/` | Admin | Create exam |
| `DELETE` | `/api/exams/{exam_id}` | Admin | Delete exam |
| **Announcements** | | | |
| `GET` | `/api/announcements/` | None | List announcements |
| `POST` | `/api/announcements/` | Admin | Create announcement |
| `PUT` | `/api/announcements/{id}` | Admin | Update announcement |
| `DELETE` | `/api/announcements/{id}` | Admin | Delete announcement |
| **Campus Locations** | | | |
| `GET` | `/api/campus-locations/` | None | List locations |
| `POST` | `/api/campus-locations/` | Admin | Create location |
| `PUT` | `/api/campus-locations/{id}` | Admin | Update location |
| `DELETE` | `/api/campus-locations/{id}` | Admin | Delete location |
| **FAQs** | | | |
| `GET` | `/api/faqs/` | None | List FAQs |
| `POST` | `/api/faqs/` | Admin | Create FAQ |
| `PUT` | `/api/faqs/{faq_id}` | Admin | Update FAQ |
| `DELETE` | `/api/faqs/{faq_id}` | Admin | Delete FAQ |
| **Financial** | | | |
| `GET` | `/api/financial/tuition` | None | List tuition fees |
| `POST` | `/api/financial/tuition` | Admin | Create tuition fee |
| **RAG** | | | |
| `POST` | `/api/rag/ingest` | Admin | Ingest text document |
| `POST` | `/api/rag/ingest/file` | Admin | Upload & ingest file |
| `POST` | `/api/rag/search` | Admin | Semantic search |
| `DELETE` | `/api/rag/documents/{source}` | Admin | Delete document chunks |
| **Voice** | | | |
| `POST` | `/api/voice/chat` | Any | Voice chat (authenticated) |
| `POST` | `/api/voice/chat/public` | None | Voice chat (public) |
| `POST` | `/api/voice/stt` | Any | Speech-to-text |
| `POST` | `/api/voice/tts` | Any | Text-to-speech |
| **Admin** | | | |
| `GET` | `/api/admin/stats` | Admin | Dashboard statistics |
| `GET` | `/api/admin/users` | Admin | List all users |
