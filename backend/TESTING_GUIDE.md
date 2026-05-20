# Backend Testing Guide

## Prerequisites

Before testing, make sure the following are running:

1. **PostgreSQL** - with `smart_university` database created and seeded
2. **Redis** - running on `localhost:6379`
3. **Virtual environment** activated: `source venv/Scripts/activate`
4. **.env** file configured with valid credentials

## Starting the Server

```bash
cd "C:/Mostafa Files/Computer Engineering/smart-university-assistant/backend"
source venv/Scripts/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Server runs at: http://127.0.0.1:8000
Swagger docs at: http://127.0.0.1:8000/docs
ReDoc at: http://127.0.0.1:8000/redoc

---

## Test Accounts (from seed data)

| Role    | Email                                         | Password   |
|---------|-----------------------------------------------|------------|
| Admin   | admin@university.edu                          | admin123   |
| Student | mostafa.hussein@students.university.edu        | student123 |
| Student | ahmad.raad@students.university.edu             | student123 |
| Student | sara.el-amin@students.university.edu           | student123 |
| Student | omar.nasser@students.university.edu            | student123 |
| Student | lina.farhat@students.university.edu            | student123 |

RFID Tags: `RFID1001` through `RFID1005` (one per student, same order as above)

---

## API Testing with cURL

### 1. Health Check

```bash
curl http://127.0.0.1:8000/
```
Expected: `{"message":"Smart University Assistant API","version":"1.0.0"}`

```bash
curl http://127.0.0.1:8000/health
```
Expected: `{"status":"healthy"}`

---

### 2. Authentication

#### Login as Admin
```bash
curl -X POST http://127.0.0.1:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@university.edu","password":"admin123"}'
```
Expected: `{"access_token":"<JWT>","token_type":"bearer","role":"admin"}`

Save the token:
```bash
ADMIN_TOKEN="<paste token here>"
```

#### Login as Student
```bash
curl -X POST http://127.0.0.1:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"mostafa.hussein@students.university.edu","password":"student123"}'
```
Save the token:
```bash
STUDENT_TOKEN="<paste token here>"
```

#### Register a New User
```bash
curl -X POST http://127.0.0.1:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email":"newstudent@students.university.edu",
    "password":"pass123",
    "role":"student",
    "first_name":"Ali",
    "last_name":"Hassan",
    "student_number":"2025001",
    "department_id":1
  }'
```

#### RFID Login (Robot Authentication)
```bash
curl -X POST http://127.0.0.1:8000/api/auth/rfid \
  -H "Content-Type: application/json" \
  -d '{"rfid_tag":"RFID1001"}'
```
Expected: Returns a short-lived (15 min) JWT token for Mostafa Hussein.

#### Get Current User Profile
```bash
curl http://127.0.0.1:8000/api/auth/me \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### Test Unauthorized Access
```bash
curl http://127.0.0.1:8000/api/auth/me
```
Expected: `401 Unauthorized`

---

### 3. Public Endpoints (No Auth Required for GET)

#### List Departments
```bash
curl http://127.0.0.1:8000/api/departments/
```
Expected: Array of 5 departments (CCE, CS, EE, ME, BA)

#### Get Single Department
```bash
curl http://127.0.0.1:8000/api/departments/1
```

#### List Courses
```bash
curl http://127.0.0.1:8000/api/courses/
```
Expected: Array of 20 courses

#### Filter Courses by Department
```bash
curl "http://127.0.0.1:8000/api/courses/?department_id=1"
```

#### Get Course with Prerequisites
```bash
curl http://127.0.0.1:8000/api/courses/3
```
Expected: Course CCE220 with prerequisite CCE200

#### List Schedules
```bash
curl "http://127.0.0.1:8000/api/schedules/?semester=Spring%202026"
```

#### List Exams
```bash
curl "http://127.0.0.1:8000/api/exams/?semester=Spring%202026"
```

#### List Announcements
```bash
curl http://127.0.0.1:8000/api/announcements/
```
Expected: 5 active announcements

#### List FAQs
```bash
curl http://127.0.0.1:8000/api/faqs/
```
Expected: 10 FAQs

#### Filter FAQs by Category
```bash
curl "http://127.0.0.1:8000/api/faqs/?category=Academic"
```

#### List Campus Locations
```bash
curl http://127.0.0.1:8000/api/campus-locations/
```
Expected: 8 locations

#### Filter Locations by Type
```bash
curl "http://127.0.0.1:8000/api/campus-locations/?location_type=lab"
```

#### List Tuition Fees
```bash
curl http://127.0.0.1:8000/api/financial/tuition
```

---

### 4. Student Endpoints (Requires Student Token)

#### My Profile
```bash
curl http://127.0.0.1:8000/api/students/me/profile \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```
Expected: Student profile with name, department, student number

#### My Enrolled Courses
```bash
curl http://127.0.0.1:8000/api/students/me/courses \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### Filter Courses by Semester
```bash
curl "http://127.0.0.1:8000/api/students/me/courses?semester=Fall%202021" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### My GPA
```bash
curl http://127.0.0.1:8000/api/students/me/gpa \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```
Expected: `{"gpa": X.XX, "total_credits_earned": XX, "total_credits_attempted": XX}`

#### My Degree Progress
```bash
curl http://127.0.0.1:8000/api/students/me/degree-progress \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```
Expected: Completion percentage and list of remaining courses

#### My Financial Summary
```bash
curl http://127.0.0.1:8000/api/students/me/financial \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### My Schedule
```bash
curl "http://127.0.0.1:8000/api/students/me/schedule?semester=Spring%202026" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

---

### 5. Admin Endpoints (Requires Admin Token)

#### Dashboard Stats
```bash
curl http://127.0.0.1:8000/api/admin/stats \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```
Expected: Counts for students, courses, departments, conversations, announcements

#### List All Users
```bash
curl http://127.0.0.1:8000/api/admin/users \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

#### Filter Users by Role
```bash
curl "http://127.0.0.1:8000/api/admin/users?role=student" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

#### Create a New Course (Admin Only)
```bash
curl -X POST http://127.0.0.1:8000/api/courses/ \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "code":"CCE320",
    "name":"Cloud Computing",
    "description":"Introduction to cloud services and architectures",
    "credits":3,
    "department_id":1,
    "semester_offered":"Spring"
  }'
```

#### Update a Course
```bash
curl -X PUT http://127.0.0.1:8000/api/courses/1 \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"description":"Updated course description"}'
```

#### Delete a Course
```bash
curl -X DELETE http://127.0.0.1:8000/api/courses/1 \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

#### Create Announcement
```bash
curl -X POST http://127.0.0.1:8000/api/announcements/ \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"System Maintenance",
    "content":"The portal will be down for maintenance on Saturday.",
    "priority":"high"
  }'
```

#### Create FAQ
```bash
curl -X POST http://127.0.0.1:8000/api/faqs/ \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "question":"How do I reset my password?",
    "answer":"Visit the IT help desk or email it@university.edu",
    "category":"IT"
  }'
```

#### Test Admin Protection (Should Fail with Student Token)
```bash
curl -X POST http://127.0.0.1:8000/api/courses/ \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"code":"TEST","name":"Test","credits":3,"department_id":1}'
```
Expected: `403 Forbidden`

---

### 6. Chat / AI Endpoints (Requires Auth + OpenAI API Key)

#### Send a Chat Message
```bash
curl -X POST http://127.0.0.1:8000/api/chat/ \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"What are the prerequisites for CCE300 Machine Learning?"}'
```
Expected: AI response with RAG-sourced context and a session_id

#### Continue a Conversation
```bash
curl -X POST http://127.0.0.1:8000/api/chat/ \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"What about CCE310?","session_id":"<session_id from above>"}'
```

#### List Chat Sessions
```bash
curl http://127.0.0.1:8000/api/chat/sessions \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### Get Session Messages
```bash
curl http://127.0.0.1:8000/api/chat/sessions/<session_id> \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

#### Delete a Session
```bash
curl -X DELETE http://127.0.0.1:8000/api/chat/sessions/<session_id> \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

---

### 7. RAG Pipeline (Admin Only)

#### Ingest a Document
```bash
curl -X POST http://127.0.0.1:8000/api/rag/ingest \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content":"The university library is open Monday to Friday from 8AM to 8PM. On Saturdays it is open from 9AM to 5PM. The library is closed on Sundays. During exam periods, extended hours apply: Monday to Saturday 8AM to 10PM.",
    "source":"library_hours.md",
    "metadata":{"category":"facilities"}
  }'
```
Expected: `{"chunks_created": X, "source": "library_hours.md"}`

#### Upload a File for Ingestion
```bash
curl -X POST http://127.0.0.1:8000/api/rag/ingest/file \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@documents/sample.txt" \
  -F "source=sample_doc"
```

#### Search RAG Embeddings
```bash
curl -X POST http://127.0.0.1:8000/api/rag/search \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"library hours","top_k":3}'
```
Expected: Array of matching text chunks with relevance scores

#### Delete a Document's Embeddings
```bash
curl -X DELETE http://127.0.0.1:8000/api/rag/documents/library_hours.md \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

### 8. Voice Endpoints (Requires Auth + OpenAI API Key)

#### Voice Chat (Full Pipeline: Audio In -> Text -> AI -> Audio Out)
```bash
curl -X POST http://127.0.0.1:8000/api/voice/chat \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -F "audio=@test_audio.wav" \
  -F "session_id=voice1" \
  --output response.mp3
```
Expected: MP3 audio file saved. Check headers `X-Session-Id` and `X-Transcription`.

#### Speech-to-Text Only
```bash
curl -X POST http://127.0.0.1:8000/api/voice/stt \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -F "audio=@test_audio.wav"
```
Expected: `{"text":"<transcribed text>"}`

#### Text-to-Speech Only
```bash
curl -X POST http://127.0.0.1:8000/api/voice/tts \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text":"Welcome to the Smart University Assistant","voice":"alloy"}' \
  --output speech.mp3
```
Expected: MP3 audio file saved

---

## Testing with Swagger UI

1. Open http://127.0.0.1:8000/docs
2. Click **Authorize** (lock icon at the top)
3. First, call `POST /api/auth/login` with admin or student credentials
4. Copy the `access_token` from the response
5. Paste it in the Authorize dialog and click **Authorize**
6. Now all endpoints will include the Bearer token automatically

---

## Automated Tests

```bash
# Run all tests
pytest

# Run with verbose output
pytest -v

# Run specific test file
pytest tests/test_auth.py -v

# Run with coverage report
pytest --cov=app --cov-report=term-missing
```

Note: Automated tests require a `smart_university_test` database:
```sql
CREATE DATABASE smart_university_test;
\c smart_university_test
CREATE EXTENSION vector;
```

---

## Testing Checklist

### Authentication
- [ ] Admin login returns JWT with role "admin"
- [ ] Student login returns JWT with role "student"
- [ ] Wrong password returns 401
- [ ] RFID login returns short-lived token
- [ ] Invalid RFID returns 404
- [ ] /me returns current user profile
- [ ] No token returns 401
- [ ] Expired token returns 401

### Public Endpoints
- [ ] Departments list returns 5 departments
- [ ] Courses list returns 20 courses
- [ ] Course detail includes prerequisites
- [ ] Course filtering by department works
- [ ] Schedules list with semester filter works
- [ ] Exams list returns midterms and finals
- [ ] Announcements list returns active only by default
- [ ] FAQs filtering by category works
- [ ] Campus locations filtering by type works
- [ ] Tuition fees list works

### Student Endpoints
- [ ] Profile returns correct student data
- [ ] GPA calculation returns valid result
- [ ] Degree progress shows completion percentage
- [ ] Financial summary shows balance
- [ ] Schedule returns enrolled courses' schedules
- [ ] Accessing student endpoints as admin returns 403

### Admin Endpoints
- [ ] Stats returns counts for all entities
- [ ] CRUD create works for courses, FAQs, announcements
- [ ] CRUD update works
- [ ] CRUD delete works
- [ ] Student token cannot access admin endpoints (403)

### Chat (Requires OpenAI Key)
- [ ] Chat returns AI response with session_id
- [ ] Continuing a session maintains context
- [ ] Sessions list shows all conversations
- [ ] Session messages are retrievable
- [ ] Session deletion works

### RAG (Requires OpenAI Key)
- [ ] Document ingestion creates chunks
- [ ] File upload ingestion works (txt, pdf)
- [ ] Search returns relevant chunks with scores
- [ ] Document deletion removes all chunks

### Voice (Requires OpenAI Key)
- [ ] STT endpoint transcribes audio
- [ ] TTS endpoint returns audio
- [ ] Voice chat full pipeline works
