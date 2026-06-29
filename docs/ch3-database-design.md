# 3.x Database Design (Data Model)

The system is built on a single **PostgreSQL** database, extended with the
**pgvector** extension so that the university's structured records and the
document embeddings used by the AI assistant can live side by side in one
engine. This consolidation is what makes Hybrid Context Fusion practical: a
single query layer reaches both the relational data (students, courses, grades)
and the semantic vector index. The database comprises 27 tables, presented below
in five functional groups, followed by the relational schema (entity-relationship
diagram) and a summary of the relationships between tables.

For each table the design is described by its columns, data types, constraints,
and the meaning of each field. The notation follows PostgreSQL/SQLAlchemy types
(for example `String(255)`, `Numeric(10,2)`, `TIMESTAMP`, `vector(1536)`).

---

## 3.x.1 Identity and Roles

These tables store every person who can log in and the academic role(s) they
hold. A single `users` row carries the login credentials; a person's academic
identity is layered on top through `students` or `faculty_members`, and a staff
member may simultaneously be a professor, department head, and/or dean.

### users Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| email | String(255) | Unique, Not Null, Indexed | Login email address |
| hashed_password | String(255) | Not Null | Bcrypt-hashed password |
| is_admin | Boolean | Not Null, Default false | Whether the user is a system administrator |
| rfid_tag | String(100) | Unique, Nullable, Indexed | RFID card identifier used for kiosk login |
| is_active | Boolean | Not Null, Default true | Whether the account is active |
| created_at | TIMESTAMP | Default now() | Date/time the account was created |
| updated_at | TIMESTAMP | Default now(), On Update | Date/time the account was last updated |

**Description:** Stores the login credentials and account status for every user (student, professor, department head, dean, or admin).

### students Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| user_id | Integer | Foreign Key → users.id, Unique | Linked login account |
| student_number | String(50) | Unique, Indexed | Official university student number |
| first_name | String(100) | Not Null | Student first name |
| last_name | String(100) | Not Null | Student last name |
| department_id | Integer | Foreign Key → departments.id, Nullable | Student's department |
| degree_plan_id | Integer | Foreign Key → degree_plans.id, Nullable | Assigned degree plan |
| enrollment_year | Integer | Not Null | Year the student enrolled |
| academic_status | ENUM (active, on_leave, suspended, graduated, withdrawn) | Default active | Current academic standing |
| phone_number | String(50) | Nullable | Contact phone number |
| date_of_birth | Date | Nullable | Date of birth |
| expected_graduation_year | Integer | Nullable | Expected year of graduation |
| gender | ENUM (male, female) | Nullable | Student gender |

**Description:** Stores student-specific information, additional to the login record in the users table.

### faculty_members Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| user_id | Integer | Foreign Key → users.id, Unique | Linked login account |
| employee_id | String(50) | Unique | Staff employee number |
| first_name | String(100) | Not Null | Staff first name |
| last_name | String(100) | Not Null | Staff last name |
| office_location | String(200) | Nullable | Office location |
| office_hours | Text | Nullable | Office hours |
| phone_number | String(50) | Nullable | Contact phone number |
| contact_email | String(255) | Nullable | Public contact email |
| bio | Text | Nullable | Short biography |
| hire_date | Date | Nullable | Date hired |
| is_active | Boolean | Default true | Whether the staff member is active |

**Description:** A single shared identity record for any staff member, holding personal information once. The role tables (professors, deans, department_heads) attach to this row.

### professors Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| faculty_member_id | Integer | Foreign Key → faculty_members.id, Unique | Linked staff identity |
| department_id | Integer | Foreign Key → departments.id | Department the professor belongs to |
| title | ENUM (Professor, Associate Professor, Assistant Professor, Lecturer, Adjunct Professor) | Default Lecturer | Academic title |
| specialization | String(200) | Nullable | Field of specialization |

**Description:** Stores professor-specific fields; personal information is inherited from faculty_members.

### deans Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| faculty_member_id | Integer | Foreign Key → faculty_members.id, Unique | Linked staff identity |
| faculty_id | Integer | Foreign Key → faculties.id | Faculty the dean leads |
| title | String(50) | Not Null | Title (e.g., Dean, Associate Dean) |
| appointment_date | Date | Not Null | Date of appointment |
| term_start | Date | Not Null | Start of the term |
| term_end | Date | Nullable | End of the term |

**Description:** Stores dean-specific fields; personal information is inherited from faculty_members.

### department_heads Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| faculty_member_id | Integer | Foreign Key → faculty_members.id, Unique | Linked staff identity |
| department_id | Integer | Foreign Key → departments.id | Department headed |
| title | String(50) | Not Null | Title (e.g., Department Head) |
| appointment_date | Date | Not Null | Date of appointment |
| term_start | Date | Not Null | Start of the term |
| term_end | Date | Nullable | End of the term |

**Description:** Stores department-head-specific fields; personal information is inherited from faculty_members.

---

## 3.x.2 Academic Structure

These tables define the university's organisational and curricular structure:
faculties and departments, the course catalogue and its prerequisites, the
degree plans students follow, and the semesters and per-semester sections in
which courses are actually offered.

### faculties Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| name | String(100) | Not Null | Faculty name |
| code | String(20) | Unique | Short faculty code |
| description | Text | Nullable | Faculty description |
| established_year | Integer | Nullable | Year the faculty was established |

**Description:** Represents a faculty (e.g., Faculty of Engineering), the top level of the academic hierarchy.

### departments Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| name | String(200) | Unique | Department name |
| code | String(20) | Unique | Short department code |
| description | Text | Nullable | Department description |
| about | Text | Nullable | Extended "about" text |
| head_of_department_id | Integer | Foreign Key → department_heads.id, Nullable | Current department head |
| faculty_id | Integer | Foreign Key → faculties.id, Nullable | Parent faculty |
| building | String(200) | Nullable | Building location |
| contact_email | String(255) | Nullable | Department contact email |
| contact_phone | String(50) | Nullable | Department contact phone |

**Description:** Represents a department, which belongs to a faculty and groups courses, students, and staff.

### courses Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| code | String(20) | Unique, Indexed | Course code (e.g., CCE400) |
| name | String(200) | Not Null | Course name |
| description | Text | Nullable | Course description |
| credits | Integer | Not Null | Credit hours |
| department_id | Integer | Foreign Key → departments.id | Owning department |
| instructor_id | Integer | Foreign Key → professors.id, Nullable | Default instructor |
| is_active | Boolean | Default true | Whether the course is active |

**Description:** Stores the course catalogue — one row per course offered by the university.

### prerequisites Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| course_id | Integer | Foreign Key → courses.id | The course that has the prerequisite |
| prerequisite_course_id | Integer | Foreign Key → courses.id | The course that must be completed first |

**Description:** Encodes the prerequisite relationships between courses; this table is read as the directed graph that drives the curriculum-graph features.

### course_sections Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| course_id | Integer | Foreign Key → courses.id, Indexed | The course being offered |
| semester_id | Integer | Foreign Key → semesters.id, Indexed | The semester of the offering |
| section_code | String(10) | Not Null | Section code (e.g., A, B) |
| instructor_id | Integer | Foreign Key → professors.id, Nullable | Section instructor |
| capacity | Integer | Default 40 | Maximum seats |
| enrolled_count | Integer | Default 0 | Current number enrolled |

**Description:** A specific offering of a course in a given semester. Unique on (course_id, semester_id, section_code).

### course_offered_seasons Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| course_id | Integer | Foreign Key → courses.id, Indexed | The course |
| season | ENUM (Fall, Spring, Summer, Winter) | Not Null | A season in which the course is normally offered |

**Description:** Lists the seasons in which a course is normally offered. Unique on (course_id, season).

### semesters Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| name | String(50) | Unique, Indexed | Semester name (e.g., Fall 2025) |
| type | ENUM (Fall, Spring, Summer, Winter) | Not Null | Semester type |
| year | Integer | Not Null | Academic year |
| start_date | Date | Not Null | Semester start date |
| end_date | Date | Not Null | Semester end date |
| registration_opens_at | TIMESTAMP (with time zone) | Not Null | When registration opens |
| registration_closes_at | TIMESTAMP (with time zone) | Not Null | When registration closes |
| add_drop_closes_at | TIMESTAMP (with time zone) | Not Null | When the add/drop window closes |
| is_current | Boolean | Default false | Marks the active semester (at most one) |

**Description:** Defines each academic semester and its registration windows. A partial unique index guarantees at most one current semester.

### degree_plans Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| name | String(200) | Not Null | Degree plan name |
| department_id | Integer | Foreign Key → departments.id | Owning department |
| total_credits_required | Integer | Not Null | Credits required to graduate |
| total_semesters | Integer | Nullable | Expected number of semesters |
| max_credits_per_semester | Integer | Default 21 | Maximum credits allowed per semester |

**Description:** Defines a degree programme and its graduation requirements.

### degree_plan_courses Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| degree_plan_id | Integer | Foreign Key → degree_plans.id | The degree plan |
| course_id | Integer | Foreign Key → courses.id | A required/elective course |
| semester_number | Integer | Nullable | Recommended semester for the course |
| is_elective | Boolean | Default false | Whether the course is an elective |

**Description:** The list of courses that make up a degree plan, with their recommended sequence.

---

## 3.x.3 Enrollment and Records

These tables capture the student's academic activity: the sections they enrol
in, the grades and attendance recorded against each enrolment, scheduled exams,
class timetables, and financial records.

### student_enrollments Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| student_id | Integer | Foreign Key → students.id | The enrolled student |
| section_id | Integer | Foreign Key → course_sections.id, Indexed | The section enrolled in |
| grade | ENUM (A+, A, …, F, I, W) | Nullable | Final letter grade |
| status | ENUM (enrolled, completed, withdrawn, failed, in_progress) | Default enrolled | Enrolment status |
| enrolled_at | TIMESTAMP | Default now() | When the enrolment was created |
| partial_grade | Numeric(4,2) | Nullable | Midterm/coursework component |
| attendance_grade | Numeric(4,2) | Nullable | Attendance component |
| final_grade | Numeric(4,2) | Nullable | Final-exam component |
| total_grade | Numeric(5,2) | Computed (generated) | Automatically computed total of the components |

**Description:** One record per student per course section, holding the grade components and final grade. The total_grade is generated automatically by the database from the component columns.

### attendance Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| enrollment_id | Integer | Foreign Key → student_enrollments.id, Indexed | The enrolment |
| session_date | Date | Indexed | Date of the class session |
| status | String(20) | Default present | present / absent / late / excused |
| notes | String(500) | Nullable | Optional notes |
| recorded_at | TIMESTAMP | Default now() | When the record was created |
| recorded_by_user_id | Integer | Foreign Key → users.id, Nullable | Who recorded the attendance |

**Description:** One attendance record per enrolment per session date. Unique on (enrollment_id, session_date).

### exams Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| section_id | Integer | Foreign Key → course_sections.id, Indexed | The section the exam belongs to |
| exam_type | ENUM (midterm, final, quiz, practical) | Not Null | Type of exam |
| exam_date | Date | Not Null | Exam date |
| start_time | Time | Not Null | Start time |
| end_time | Time | Not Null | End time |
| location | String(200) | Nullable | Exam location |

**Description:** Stores scheduled exams for course sections.

### schedules Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| section_id | Integer | Foreign Key → course_sections.id, Indexed | The section |
| instructor_name | String(200) | Nullable | Instructor name shown on the timetable |
| day_of_week | ENUM (Monday … Sunday) | Not Null | Day of the class |
| start_time | Time | Not Null | Start time |
| end_time | Time | Not Null | End time |
| room | String(50) | Nullable | Room |
| building | String(200) | Nullable | Building |

**Description:** Weekly timetable entries for each course section.

### tuition_fees Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| department_id | Integer | Foreign Key → departments.id | The department the fee applies to |
| academic_year | String(20) | Not Null | Academic year (e.g., 2025-2026) |
| per_credit_fee | Numeric(10,2) | Not Null | Fee per credit hour |
| registration_fee | Numeric(10,2) | Default 0 | Flat registration fee |
| description | Text | Nullable | Notes |

**Description:** Stores the tuition rates per department and academic year.

### financial_records Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| student_id | Integer | Foreign Key → students.id | The student |
| semester_id | Integer | Foreign Key → semesters.id, Indexed | The semester billed |
| total_amount | Numeric(10,2) | Not Null | Total amount due |
| paid_amount | Numeric(10,2) | Default 0 | Amount paid |
| due_date | Date | Nullable | Payment due date |
| status | String(20) | Default pending | paid / pending / overdue |
| payment_date | TIMESTAMP | Nullable | When payment was made |
| created_at | TIMESTAMP | Default now() | When the record was created |

**Description:** Tracks each student's tuition charges and payment status per semester.

### course_materials Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| course_id | Integer | Foreign Key → courses.id, Indexed | The course the material belongs to |
| title | String(200) | Not Null | Material title |
| description | Text | Nullable | Description |
| filename | String(255) | Not Null | Original file name |
| content_type | String(100) | Default application/pdf | MIME type |
| size_bytes | Integer | Not Null | File size in bytes |
| data | BYTEA | Not Null | The binary file content (PDF) |
| uploaded_by_user_id | Integer | Foreign Key → users.id, Nullable | Who uploaded the file |
| uploaded_at | TIMESTAMP | Default now() | Upload time |

**Description:** Stores PDF course materials uploaded by professors, kept directly in the database as binary data.

---

## 3.x.4 Knowledge Base and Retrieval (RAG)

These tables hold the institutional knowledge that grounds the AI assistant: the
embedded document chunks searched by semantic similarity, and the FAQ and campus
location records.

### rag_embeddings Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| content | Text | Not Null | The chunk of source text |
| embedding | vector(1536) | HNSW index (cosine) | Semantic embedding of the chunk |
| source_document | String(500) | Indexed | Name of the source document |
| chunk_index | Integer | Not Null | Position of the chunk within the document |
| metadata | JSONB | Default {} | Extra metadata, including the content-trust tier (CVTS) |
| created_at | TIMESTAMP | Default now() | When the chunk was indexed |
| target_roles | ENUM[] (userrole array) | Not Null, Default {} | Roles permitted to retrieve this chunk |
| faculty_id | Integer | Foreign Key → faculties.id, Nullable | Faculty visibility scope |
| department_id | Integer | Foreign Key → departments.id, Nullable | Department visibility scope |
| target_year | Integer | Nullable | Year-of-study visibility scope |

**Description:** Stores document chunks together with their 1536-dimension embedding vector, indexed with pgvector's HNSW index for fast cosine-similarity search. The role/faculty/department/year columns implement the retrieval-time access control of the Permission Firewall.

### faqs Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| question | Text | Not Null | The question |
| answer | Text | Not Null | The answer |
| category | String(100) | Not Null | FAQ category |
| is_active | Boolean | Default true | Whether the FAQ is shown |
| created_at | TIMESTAMP | Default now() | When the FAQ was created |

**Description:** Stores frequently asked questions and answers used by the assistant and the public site.

### campus_locations Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| name | String(200) | Not Null | Location name |
| building | String(200) | Nullable | Building |
| floor | String(20) | Nullable | Floor |
| room_number | String(50) | Nullable | Room number |
| location_type | String(50) | Not Null | lab / library / office / cafeteria / lecture_hall / other |
| description | Text | Nullable | Description |
| directions_text | Text | Nullable | Wayfinding directions |

**Description:** Stores campus places so the assistant can answer "where is …" questions.

---

## 3.x.5 Conversation and Communication

These tables store the assistant's conversation history and the institutional
announcements broadcast to scoped audiences.

### conversation_logs Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| user_id | Integer | Foreign Key → users.id | The user in the conversation |
| session_id | String(50) | Indexed | Conversation session identifier |
| role | String(20) | Not Null | user / assistant |
| content | Text | Not Null | The message text |
| created_at | TIMESTAMP | Default now() | When the message was sent |

**Description:** Stores each message of every AI conversation, enabling multi-turn context and history.

### announcements Table

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| id | Integer | Primary Key | Unique identifier |
| title | String(300) | Not Null | Announcement title |
| content | Text | Not Null | Announcement body |
| target_roles | ENUM[] (userrole array) | Not Null, Default {} | Roles the announcement targets |
| faculty_id | Integer | Foreign Key → faculties.id, Nullable | Faculty scope |
| department_id | Integer | Foreign Key → departments.id, Nullable | Department scope |
| course_id | Integer | Foreign Key → courses.id, Nullable | Course scope |
| target_year | Integer | Nullable | Year-of-study scope |
| created_by_user_id | Integer | Foreign Key → users.id, Nullable | Author |
| priority | String(20) | Default normal | low / normal / high |
| is_active | Boolean | Default true | Whether the announcement is shown |
| created_at | TIMESTAMP | Default now() | When created |
| expires_at | TIMESTAMP | Nullable | When the announcement expires |

**Description:** Stores announcements with audience-scoping columns, so each announcement is shown only to the intended roles, faculty, department, course, or year.

---

## 3.x.6 Relational Schema

The relational schema (entity-relationship diagram) below illustrates the tables,
their attributes, and the relationships between them. The principal relationships
are summarised afterwards.

**[Insert your ERD figure here — e.g., Figure 3.x: Entity-Relationship Diagram]**

- **students** (many) reference **users** (one) via `user_id` — one user account corresponds to one student profile (One-to-One).
- **students** (many) reference **departments** (one) via `department_id` — one department can have many students (One-to-Many).
- **students** (many) reference **degree_plans** (one) via `degree_plan_id` — one degree plan can be followed by many students (One-to-Many).
- **faculty_members** (many) reference **users** (one) via `user_id` — one user account corresponds to one staff identity (One-to-One).
- **professors / deans / department_heads** (one each) reference **faculty_members** (one) via `faculty_member_id` — a staff identity can hold each role at most once (One-to-One).
- **professors** (many) reference **departments** (one) via `department_id` — one department can have many professors (One-to-Many).
- **deans** (many) reference **faculties** (one) via `faculty_id` — one faculty can have many deans over time (One-to-Many).
- **department_heads** (many) reference **departments** (one) via `department_id` — one department can have many heads over time (One-to-Many).
- **departments** (many) reference **faculties** (one) via `faculty_id` — one faculty can have many departments (One-to-Many).
- **departments** (one) reference **department_heads** (one) via `head_of_department_id` — a department has one current head (One-to-One).
- **courses** (many) reference **departments** (one) via `department_id` — one department can offer many courses (One-to-Many).
- **courses** (many) reference **professors** (one) via `instructor_id` — one professor can teach many courses (One-to-Many).
- **prerequisites** (many) reference **courses** (one) via `course_id` and `prerequisite_course_id` — a course can have many prerequisites and be a prerequisite for many others (self-referential, Many-to-Many).
- **course_sections** (many) reference **courses** (one) via `course_id` — one course can have many sections (One-to-Many).
- **course_sections** (many) reference **semesters** (one) via `semester_id` — one semester can have many sections (One-to-Many).
- **course_sections** (many) reference **professors** (one) via `instructor_id` — one professor can teach many sections (One-to-Many).
- **course_offered_seasons** (many) reference **courses** (one) via `course_id` — one course can be offered in many seasons (One-to-Many).
- **degree_plans** (many) reference **departments** (one) via `department_id` — one department can have many degree plans (One-to-Many).
- **degree_plan_courses** (many) reference **degree_plans** (one) via `degree_plan_id` — one degree plan contains many courses (One-to-Many).
- **degree_plan_courses** (many) reference **courses** (one) via `course_id` — one course can appear in many degree plans (One-to-Many).
- **student_enrollments** (many) reference **students** (one) via `student_id` — one student can have many enrollments (One-to-Many).
- **student_enrollments** (many) reference **course_sections** (one) via `section_id` — one section can have many enrollments (One-to-Many).
- **attendance** (many) reference **student_enrollments** (one) via `enrollment_id` — one enrolment can have many attendance records (One-to-Many).
- **attendance** (many) reference **users** (one) via `recorded_by_user_id` — one user can record many attendance entries (One-to-Many).
- **exams** (many) reference **course_sections** (one) via `section_id` — one section can have many exams (One-to-Many).
- **schedules** (many) reference **course_sections** (one) via `section_id` — one section can have many timetable entries (One-to-Many).
- **tuition_fees** (many) reference **departments** (one) via `department_id` — one department can have many fee records (One-to-Many).
- **financial_records** (many) reference **students** (one) via `student_id` — one student can have many financial records (One-to-Many).
- **financial_records** (many) reference **semesters** (one) via `semester_id` — one semester can have many financial records (One-to-Many).
- **course_materials** (many) reference **courses** (one) via `course_id` — one course can have many materials (One-to-Many).
- **course_materials** (many) reference **users** (one) via `uploaded_by_user_id` — one user can upload many materials (One-to-Many).
- **rag_embeddings** (many) reference **faculties / departments** (one) via `faculty_id` / `department_id` — embeddings may be scoped to a faculty or department (One-to-Many, optional).
- **conversation_logs** (many) reference **users** (one) via `user_id` — one user can have many conversation messages (One-to-Many).
- **announcements** (many) reference **faculties / departments / courses / users** (one) via their respective foreign keys — announcements may be scoped to a faculty, department, or course, and are linked to their author (One-to-Many, optional).
