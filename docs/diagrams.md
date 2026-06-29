# Smart University Assistant — Diagrams

Rendered with [Mermaid](https://mermaid.js.org) and [PlantUML](https://plantuml.com).
The architecture renders on GitHub / VS Code (Mermaid). The use-case is PlantUML —
render it at <https://www.plantuml.com/plantuml> or the VS Code *PlantUML* extension,
then export PNG/SVG for the report.

Shared colour legend:

- **Light navy** = Frontend / UI
- **Gold/sand** = Backend / API
- **Green** = Database
- **Clay** = External AI services
- **Steel** = Actors / users

---

## 1. System Architecture

```mermaid
%%{init: {'theme':'base','flowchart': {'curve':'basis','nodeSpacing':75,'rankSpacing':110,'htmlLabels':true,'padding':16}, 'themeVariables': {'fontSize':'16px','fontFamily':'Segoe UI, Roboto, Helvetica, Arial, sans-serif','edgeLabelBackground':'#ffffff'}}}%%
flowchart TB
  classDef client   fill:#eef1f4,stroke:#4d6b80,stroke-width:1.5px,color:#1f2a38;
  classDef frontend fill:#e7ecf1,stroke:#2f3d4d,stroke-width:1.5px,color:#1f2a38;
  classDef backend  fill:#f3e9da,stroke:#b8946c,stroke-width:1.5px,color:#1f2a38;
  classDef db       fill:#e4ece6,stroke:#3f7355,stroke-width:1.5px,color:#1f2a38;
  classDef external fill:#f1e4dd,stroke:#b06848,stroke-width:1.5px,color:#1f2a38;

  U["<b>Users</b><br/>Student, Professor, Department&nbsp;Head<br/>Dean, Admin"]:::client

  subgraph FE["<b>Frontend — React + Vite (SPA)</b>"]
    direction TB
    RT["<b>Routing &amp; guards</b><br/>routes.config, sidebar.config<br/>PortalLayout, RoleRoute"]:::frontend
    PG["<b>Role portal pages</b><br/>chat, courses, schedule, admin"]:::frontend
    ST["<b>State</b><br/>Zustand auth (JWT), React Query"]:::frontend
    AX["<b>API clients (axios)</b>"]:::frontend
    RT --> PG --> AX
    ST --- AX
  end

  subgraph BE["<b>Backend — FastAPI (REST)</b>"]
    direction TB
    AUTH["<b>Auth &amp; RBAC</b><br/>JWT, role guards"]:::backend
    RTR["<b>Routers</b><br/>students, professors, deans, hod<br/>admin, courses, voice, chat"]:::backend
    AGENTS["<b>AI agents (per role)</b><br/>student, professor, hod, dean, admin<br/>+ function executor"]:::backend
    SVC["<b>Domain services</b><br/>registration, attendance, exams<br/>announcements, materials"]:::backend
    RAG["<b>RAG service</b><br/>chunk → embed → similarity search"]:::backend
    VOX["<b>Voice service</b><br/>speech-to-text + text-to-speech"]:::backend
    AUTH --> RTR
    RTR --> AGENTS
    RTR --> SVC
    AGENTS --> RAG
    RTR --> VOX
  end

  subgraph DATA["<b>Data layer</b>"]
    direction TB
    DB[("<b>PostgreSQL</b><br/>users, students, courses<br/>enrollments, announcements")]:::db
    VEC[("<b>pgvector</b><br/>RagEmbedding store")]:::db
    RDS[("<b>Redis</b><br/>cache, sessions")]:::db
  end

  subgraph EXT["<b>External AI services</b>"]
    direction TB
    OAI["<b>OpenAI</b><br/>Chat, Embeddings, Whisper STT, TTS"]:::external
    GTTS["<b>Google Cloud</b><br/>Text-to-Speech"]:::external
  end

  U -->|"<b>HTTPS</b>"| FE
  AX -->|"<b>REST /api (Bearer JWT)</b>"| BE
  AGENTS --> DB
  SVC --> DB
  RAG --> VEC
  RAG --> RDS
  AGENTS --> OAI
  RAG --> OAI
  VOX --> OAI
  VOX --> GTTS

  linkStyle default stroke:#4a5568,stroke-width:1.2px

  style FE   fill:#f7f9fb,stroke:#2f3d4d,stroke-width:2.5px
  style BE   fill:#fbf6ee,stroke:#b8946c,stroke-width:2.5px
  style DATA fill:#f1f7f3,stroke:#3f7355,stroke-width:2.5px
  style EXT  fill:#f9efe9,stroke:#b06848,stroke-width:2.5px
```

---

## 2. Use-Case Diagram

![Use-case diagram](use-case-diagram.svg)

> Classic UML use-case diagram, **hand-laid** for a clean report figure (PlantUML's
> auto-layout could not place 30+ use cases without tangling). A base **User** actor
> generalises all five roles, so the universal use cases (sign in, AI assistant, view
> schedule, manage account) attach once to *User* and every role inherits them. Actors
> sit on **both sides** of the system boundary — *Student* and *Professor* on the left,
> *Department Head*, *Dean* and *Admin* on the right. Dashed `«include»` / `«extend»`
> arrows show reused / optional behaviour. Professor, Department Head, Dean and Admin
> all post announcements by chatting with the assistant (it exposes a send-announcement
> tool), so their *post announcement* use cases `«extend»` *Use AI assistant*.
>
> The use cases were taken from the actual page + API behaviour of each role, not just
> the menu labels — e.g. the professor's *Enter grades* (done through the exams grade
> sheet) and the dean's *Manage departments* / *Manage dept. heads* (create / delete a
> department, assign or promote a head). A few **shared** use cases are role-scoped:
> *View schedule* and *View exams* show each role only their own slice (student = own
> enrolments, professor = own teaching, HoD = department, dean = faculty), and *Admin's*
> equivalents are the management screens. Admin's *Manage users* groups the
> students / professors / deans screens (near-identical CRUD); say the word to split them.
>
> Ovals reuse the **same soft tints as the System Architecture diagram** above, colour-
> coded by role group: **gold** = shared / universal core, **navy** = student, **green**
> = professor, **clay** = oversight (Department Head + Dean), **steel** = admin.
>
> **Files:** [`use-case-diagram.svg`](use-case-diagram.svg) (vector) and
> [`use-case-diagram.png`](use-case-diagram.png) (3200&nbsp;px, drop straight into Word).
> Edit the layout in [`gen_usecase.py`](gen_usecase.py) and regenerate with
> `python docs/gen_usecase.py` (then re-export the PNG with
> `python -c "import cairosvg; cairosvg.svg2png(url='docs/use-case-diagram.svg', write_to='docs/use-case-diagram.png', output_width=3200)"`).

---

## 3. Entity-Relationship Diagram (Database)

```mermaid
%%{init: {'layout':'elk','theme':'base','themeVariables': {'lineColor':'#4a5568','primaryColor':'#f3e9da','primaryBorderColor':'#b8946c','primaryTextColor':'#1f2a38'}}}%%
erDiagram
  USER ||--o| STUDENT : "is"
  USER ||--o| FACULTY_MEMBER : "is"
  FACULTY_MEMBER ||--o| PROFESSOR : "is"
  FACULTY_MEMBER ||--o| DEAN : "is"
  FACULTY_MEMBER ||--o| DEPARTMENT_HEAD : "is"

  FACULTY ||--o{ DEPARTMENT : "has"
  FACULTY ||--o{ DEAN : "led by"
  DEPARTMENT ||--o| DEPARTMENT_HEAD : "headed by"
  DEPARTMENT ||--o{ PROFESSOR : "employs"
  DEPARTMENT ||--o{ STUDENT : "enrolls"
  DEPARTMENT ||--o{ COURSE : "offers"
  DEPARTMENT ||--o{ DEGREE_PLAN : "defines"
  DEPARTMENT ||--o{ TUITION_FEE : "sets"

  STUDENT ||--o{ STUDENT_ENROLLMENT : "registers"
  STUDENT ||--o{ FINANCIAL_RECORD : "owes"
  DEGREE_PLAN ||--o{ STUDENT : "followed by"

  PROFESSOR ||--o{ COURSE : "teaches"
  PROFESSOR ||--o{ COURSE_SECTION : "instructs"

  COURSE ||--o{ COURSE_SECTION : "scheduled as"
  COURSE ||--o{ COURSE_OFFERED_SEASON : "offered in"
  COURSE ||--o{ PREREQUISITE : "requires"
  COURSE ||--o{ DEGREE_PLAN_COURSE : "part of"
  COURSE ||--o{ COURSE_MATERIAL : "has"
  COURSE ||--o{ ANNOUNCEMENT : "about"

  SEMESTER ||--o{ COURSE_SECTION : "holds"
  SEMESTER ||--o{ FINANCIAL_RECORD : "billed in"

  COURSE_SECTION ||--o{ STUDENT_ENROLLMENT : "has"
  COURSE_SECTION ||--o{ SCHEDULE : "meets at"
  COURSE_SECTION ||--o{ EXAM : "assessed by"

  STUDENT_ENROLLMENT ||--o{ ATTENDANCE : "tracked by"
  DEGREE_PLAN ||--o{ DEGREE_PLAN_COURSE : "lists"

  USER ||--o{ ATTENDANCE : "records"
  USER ||--o{ COURSE_MATERIAL : "uploads"
  USER ||--o{ ANNOUNCEMENT : "posts"
  USER ||--o{ CONVERSATION_LOG : "chats"

  FACULTY ||--o{ ANNOUNCEMENT : "targets"
  DEPARTMENT ||--o{ ANNOUNCEMENT : "targets"
  FACULTY ||--o{ RAG_EMBEDDING : "scopes"
  DEPARTMENT ||--o{ RAG_EMBEDDING : "scopes"

  USER {
    int id PK
    string email UK
    string hashed_password
    string rfid_tag UK
    bool is_admin
    bool is_active
  }
  STUDENT {
    int id PK
    int user_id FK "UK"
    int department_id FK
    int degree_plan_id FK
    string student_number UK
    string first_name
    string last_name
    int enrollment_year
    enum academic_status
  }
  FACULTY_MEMBER {
    int id PK
    int user_id FK "UK"
    string employee_id UK
    string first_name
    string last_name
    date hire_date
  }
  PROFESSOR {
    int id PK
    int faculty_member_id FK "UK"
    int department_id FK
    enum title
    string specialization
  }
  DEAN {
    int id PK
    int faculty_member_id FK "UK"
    int faculty_id FK
    date term_start
    date term_end
  }
  DEPARTMENT_HEAD {
    int id PK
    int faculty_member_id FK "UK"
    int department_id FK
    date term_start
    date term_end
  }
  FACULTY {
    int id PK
    string name
    string code UK
    int established_year
  }
  DEPARTMENT {
    int id PK
    int faculty_id FK
    int head_of_department_id FK
    string name UK
    string code UK
    string building
  }
  COURSE {
    int id PK
    int department_id FK
    int instructor_id FK
    string code UK
    string name
    int credits
    bool is_active
  }
  PREREQUISITE {
    int id PK
    int course_id FK
    int prerequisite_course_id FK
  }
  COURSE_OFFERED_SEASON {
    int id PK
    int course_id FK
    enum season
  }
  COURSE_SECTION {
    int id PK
    int course_id FK
    int semester_id FK
    int instructor_id FK
    string section_code
    int capacity
    int enrolled_count
  }
  SEMESTER {
    int id PK
    string name UK
    enum type
    int year
    bool is_current
  }
  STUDENT_ENROLLMENT {
    int id PK
    int student_id FK
    int section_id FK
    enum status
    enum grade
    decimal partial_grade
    decimal final_grade
    decimal total_grade
  }
  DEGREE_PLAN {
    int id PK
    int department_id FK
    string name
    int total_credits_required
    int max_credits_per_semester
  }
  DEGREE_PLAN_COURSE {
    int id PK
    int degree_plan_id FK
    int course_id FK
    int semester_number
    bool is_elective
  }
  SCHEDULE {
    int id PK
    int section_id FK
    enum day_of_week
    time start_time
    time end_time
    string room
  }
  EXAM {
    int id PK
    int section_id FK
    enum exam_type
    date exam_date
    time start_time
    string location
  }
  ATTENDANCE {
    int id PK
    int enrollment_id FK
    int recorded_by_user_id FK
    date session_date
    string status
  }
  COURSE_MATERIAL {
    int id PK
    int course_id FK
    int uploaded_by_user_id FK
    string title
    string filename
    int size_bytes
  }
  FINANCIAL_RECORD {
    int id PK
    int student_id FK
    int semester_id FK
    decimal total_amount
    decimal paid_amount
    string status
  }
  TUITION_FEE {
    int id PK
    int department_id FK
    string academic_year
    decimal per_credit_fee
  }
  ANNOUNCEMENT {
    int id PK
    int faculty_id FK
    int department_id FK
    int course_id FK
    int created_by_user_id FK
    string title
    array target_roles
    string priority
  }
  CONVERSATION_LOG {
    int id PK
    int user_id FK
    string session_id
    string role
    text content
  }
  RAG_EMBEDDING {
    int id PK
    int faculty_id FK
    int department_id FK
    text content
    vector embedding
    array target_roles
  }
  FAQ {
    int id PK
    text question
    text answer
    string category
  }
  CAMPUS_LOCATION {
    int id PK
    string name
    string building
    string location_type
  }
```

> Generated from the SQLAlchemy models in `backend/app/models/`. Crow's-foot notation:
> `||--o{` = one-to-many (optional), `||--o|` = one-to-one (optional). **PK** = primary
> key, **FK** = foreign key, **UK** = unique. Academic identities use **joined-table
> inheritance**: every `USER` is *either* a `STUDENT` *or* a `FACULTY_MEMBER`, and a
> `FACULTY_MEMBER` may additionally be a `PROFESSOR`, `DEAN`, and/or `DEPARTMENT_HEAD`.
> `PREREQUISITE` and `DEGREE_PLAN_COURSE` are junction tables; `RAG_EMBEDDING.embedding`
> is a pgvector `Vector(1536)` column for semantic search. `FAQ` and `CAMPUS_LOCATION`
> are standalone reference tables (no foreign keys).
>
> Layout uses Mermaid's **ELK engine** (`'layout':'elk'`) for orthogonal routing and
> minimal line crossings — render with an ELK-capable viewer (recent VS Code, or
> <https://mermaid.live>). A high-res export is included as
> [`erd-diagram.png`](erd-diagram.png) (~6000&nbsp;px — drop into Word and crop as
> needed). To regenerate the PNG:
> `npx -y @mermaid-js/mermaid-cli -i docs/_erd.mmd -o docs/erd-diagram.png -w 4200 -s 2`.

---

## 4. Class Diagram (Backend Design)

```mermaid
%%{init: {'layout':'elk','theme':'base','themeVariables': {'lineColor':'#4a5568','primaryColor':'#f3e9da','primaryBorderColor':'#b8946c','primaryTextColor':'#1f2a38','classText':'#1f2a38'}}}%%
classDiagram
  direction TB

  %% ===== Domain model (SQLAlchemy ORM entities) =====
  class Base {
    <<abstract>>
    +int id
    +datetime created_at
    +datetime updated_at
  }
  class User {
    +str email
    +str hashed_password
    +str rfid_tag
    +bool is_admin
    +get_roles() list~str~
  }
  class Student {
    +str student_number
    +int enrollment_year
    +AcademicStatus academic_status
  }
  class FacultyMember {
    +str employee_id
    +str first_name
    +str last_name
  }
  class Professor {
    +ProfessorTitle title
    +str specialization
  }
  class Dean {
    +int faculty_id
    +date term_start
  }
  class DepartmentHead {
    +int department_id
    +date term_start
  }
  class RagEmbedding {
    +str content
    +Vector embedding
    +list~str~ target_roles
  }
  class ConversationLog {
    +str session_id
    +str role
    +str content
  }

  Base <|-- User
  Base <|-- Student
  Base <|-- FacultyMember
  Base <|-- Professor
  Base <|-- Dean
  Base <|-- DepartmentHead
  User "1" --> "0..1" Student : profile
  User "1" --> "0..1" FacultyMember : profile
  FacultyMember "1" --> "0..1" Professor : role
  FacultyMember "1" --> "0..1" Dean : role
  FacultyMember "1" --> "0..1" DepartmentHead : role

  %% ===== API layer (FastAPI routers, grouped by concern) =====
  class ChatRouter {
    <<router>>
    +chat / voice endpoints
    +JWT role guard
  }
  class PortalRouter {
    <<router>>
    +student / professor endpoints
    +JWT role guard
  }
  class AdminRouter {
    <<router>>
    +admin / dean / HoD endpoints
    +JWT role guard
  }

  %% ===== Chat coordination =====
  class ChatService {
    <<service>>
    +chat(db, user_id, session_id, message) dict
  }
  class ConversationService {
    <<service>>
    +save_message() ConversationLog
    +get_history() list
    +get_user_sessions() list
    +delete_session()
  }

  %% ===== Role-scoped AI agents =====
  class AgentService {
    <<service>>
    +process_message() dict
    -_handle_tool_calls()
    -_make_api_request()
  }
  class ProfessorAgentService {
    <<service>>
    +process_professor_message() dict
    -_execute_tool()
  }
  class HodAgentService {
    <<service>>
    +process_hod_message() dict
    -_execute_tool()
  }
  class DeanAgentService {
    <<service>>
    +process_dean_message() dict
    -_execute_tool()
  }
  class AdminAgentService {
    <<service>>
    +process_admin_message() dict
    -_execute_tool()
  }
  class FunctionExecutor {
    +AsyncSession db
    +int student_id
    +int professor_id
    +execute(name, args) str
    -_require_student()
  }

  %% ===== AI infrastructure =====
  class RagService {
    <<service>>
    +chunk_text() list
    +generate_embedding() list
    +ingest_document() int
    +similarity_search() list
  }
  class VoiceService {
    <<service>>
    +speech_to_text() str
    +text_to_speech() bytes
    +google_text_to_speech() bytes
  }

  %% ===== Auth =====
  class AuthService {
    <<service>>
    +authenticate_user() User
    +authenticate_rfid() User
    +issue_token() str
    +register_user() User
    +compute_user_roles() list
  }

  %% ===== Domain services =====
  class StudentService {
    <<service>>
    +calculate_gpa()
    +get_degree_progress()
    +register_for_course()
  }
  class RegistrationService {
    <<service>>
    +get_eligible_courses()
    +validate_cart() CartValidation
    +register()
    +drop()
  }
  class ProfessorService {
    <<service>>
    +get_course_students()
    +update_student_grade()
    +get_student_academic_info()
  }
  class DepartmentHeadService {
    <<service>>
    +get_department_statistics()
    +create_department_announcement()
    +get_department_exams()
  }
  class DeanService {
    <<service>>
    +get_faculty_statistics()
    +assign_department_head()
    +create_faculty_announcement()
  }
  class UniversityService {
    <<service>>
    +get_announcements()
    +search_courses()
    +search_faqs()
  }
  class AttendanceService {
    <<service>>
    +mark_attendance()
    +get_attendance_summary()
  }
  class AdminService {
    <<service>>
    +manage_users()
    +manage_catalog()
    +manage_semesters()
  }
  class CourseMaterialService {
    <<service>>
    +upload_material()
    +get_materials()
  }
  class AnnouncementScope {
    <<dataclass>>
    +str role
    +list faculty_ids
    +bool is_admin
  }
  class CartValidation {
    <<dataclass>>
    +bool ok
    +list errors
  }

  %% ===== External systems =====
  class OpenAI {
    <<external>>
    +chat_completions()
    +embeddings()
    +whisper_stt()
    +tts()
  }
  class GoogleTTS {
    <<external>>
    +synthesize()
  }
  class Redis {
    <<external>>
    +get()
    +setex()
  }

  %% ===== Dependencies (uses) =====
  ChatService ..> AgentService
  ChatService ..> ConversationService
  ConversationService ..> ConversationLog
  AgentService ..> FunctionExecutor
  AgentService ..> OpenAI
  ProfessorAgentService ..> OpenAI
  ProfessorAgentService ..> ProfessorService
  ProfessorAgentService ..> RagService
  HodAgentService ..> OpenAI
  HodAgentService ..> DepartmentHeadService
  HodAgentService ..> RagService
  DeanAgentService ..> OpenAI
  DeanAgentService ..> DeanService
  DeanAgentService ..> RagService
  AdminAgentService ..> OpenAI
  AdminAgentService ..> RagService
  FunctionExecutor ..> StudentService
  FunctionExecutor ..> RegistrationService
  FunctionExecutor ..> ProfessorService
  FunctionExecutor ..> DepartmentHeadService
  FunctionExecutor ..> DeanService
  FunctionExecutor ..> UniversityService
  FunctionExecutor ..> RagService
  RagService ..> OpenAI
  RagService ..> Redis
  RagService ..> RagEmbedding
  RagService ..> AnnouncementScope
  VoiceService ..> OpenAI
  VoiceService ..> GoogleTTS
  AuthService ..> User
  StudentService ..> RegistrationService
  RegistrationService ..> CartValidation
  UniversityService ..> AnnouncementScope

  ChatRouter ..> ChatService
  ChatRouter ..> AgentService
  ChatRouter ..> ProfessorAgentService
  ChatRouter ..> HodAgentService
  ChatRouter ..> DeanAgentService
  ChatRouter ..> AdminAgentService
  ChatRouter ..> VoiceService
  PortalRouter ..> AuthService
  PortalRouter ..> StudentService
  PortalRouter ..> RegistrationService
  PortalRouter ..> ProfessorService
  PortalRouter ..> AttendanceService
  PortalRouter ..> CourseMaterialService
  PortalRouter ..> UniversityService
  AdminRouter ..> AdminService
  AdminRouter ..> DepartmentHeadService
  AdminRouter ..> DeanService
```

> The backend is a service-oriented design. **Real classes**: the SQLAlchemy ORM
> entities (all inherit `Base`; identity uses 1:1 *profile* associations — a `User` has
> a `Student` *or* a `FacultyMember`, which in turn may be a `Professor`, `Dean` and/or
> `DepartmentHead`), the `FunctionExecutor` tool dispatcher, and the `AnnouncementScope`
> / `CartValidation` dataclasses. The functional service modules are shown with the
> `«service»` stereotype (their public functions as operations) — the conventional UML
> way to model Python function modules. The `«router»` classes are the FastAPI endpoint
> layer (the ~11 routers grouped into chat/voice, student-professor portal, and
> admin/dean/HoD) — every request enters through a router, which delegates to a service.
> Dashed arrows are *uses* dependencies. `«external»` = third-party systems (OpenAI,
> Google Cloud TTS, Redis).
>
> **Render:** ELK layout (recent VS Code / <https://mermaid.live>); high-res export:
> [`class-diagram.png`](class-diagram.png).

---

## 5. Sequence Diagram — AI Assistant (RAG + Voice) Flow

```mermaid
%%{init: {'theme':'base','themeVariables': {'primaryColor':'#f3e9da','primaryBorderColor':'#b8946c','primaryTextColor':'#1f2a38','lineColor':'#4a5568','signalColor':'#4a5568','signalTextColor':'#1f2a38','actorBkg':'#f3e9da','actorBorder':'#b8946c','actorTextColor':'#1f2a38','noteBkgColor':'#eef1f4','noteBorderColor':'#4d6b80','activationBkgColor':'#e7ecf1','activationBorderColor':'#4d6b80','labelBoxBkgColor':'#f1e4dd','labelBoxBorderColor':'#b06848'}}}%%
sequenceDiagram
  autonumber
  actor U as User
  participant FE as Frontend<br/>(React SPA)
  participant API as FastAPI Router<br/>+ JWT guard
  participant AG as Role Agent
  participant FX as FunctionExecutor
  participant RAG as RagService
  participant CACHE as Redis
  participant DB as PostgreSQL<br/>+ pgvector
  participant AI as OpenAI
  participant TTS as Voice TTS<br/>(Google / OpenAI)

  opt Voice input
    U->>FE: speak (microphone)
    FE->>API: POST /api/voice/transcribe (audio)
    API->>AI: Whisper speech-to-text
    AI-->>API: transcript
    API-->>FE: text
  end

  U->>FE: Ask a question
  FE->>API: POST /api/chat {message, session_id}<br/>Authorization: Bearer JWT
  activate API
  API->>API: verify JWT, resolve role
  API->>AG: process_message(user, message)
  activate AG
  AG->>DB: load conversation history
  DB-->>AG: recent messages

  loop until no more tool calls
    AG->>AI: chat.completions(system + history + tools)
    AI-->>AG: tool call: search_knowledge_base(query)

    AG->>FX: execute(tool, args)
    activate FX
    Note over AG,FX: every tool dispatches the same way —<br/>RAG search shown as the example
    FX->>RAG: similarity_search(query, scope)
    activate RAG
    RAG->>CACHE: get embedding (emb:hash)
    alt cache miss
      CACHE-->>RAG: none
      RAG->>AI: embeddings(query)
      AI-->>RAG: vector[1536]
      RAG->>CACHE: setex(emb:hash, vector)
    else cache hit
      CACHE-->>RAG: vector[1536]
    end
    RAG->>DB: pgvector cosine search<br/>(RagEmbedding) + role visibility filter
    DB-->>RAG: top-k chunks
    RAG-->>FX: chunks
    deactivate RAG
    FX-->>AG: tool result (JSON)
    deactivate FX
  end

  AG->>AI: chat.completions(+ tool results)
  AI-->>AG: final answer
  AG->>DB: save user + assistant messages
  AG-->>API: {response, sources}
  deactivate AG
  API-->>FE: 200 {response, sources}
  deactivate API
  FE-->>U: render answer

  opt Voice output
    FE->>API: POST /api/voice/tts {text, language}
    API->>TTS: synthesize speech
    TTS-->>API: MP3 audio
    API-->>FE: audio
    FE-->>U: play spoken reply
  end
```

> The runtime flow of a single assistant message, taken from `chat_service` →
> `agent_service` / the role agents → `function_executor` → `rag_service`. The user's
> message (typed, or spoken via Whisper STT) hits a JWT-guarded router, which invokes
> the role-scoped agent. The agent calls OpenAI with its tool definitions; when the
> model requests a tool, the **FunctionExecutor** dispatches it — RAG search is shown,
> but every tool (grades, courses, announcements...) flows the same way. **RagService**
> embeds the query (Redis-cached), runs a **pgvector** cosine search with a role-based
> visibility filter, and returns the top-k chunks. The agent loops until the model has
> no more tool calls, persists the turn to `ConversationLog`, and returns the answer
> (plus its sources). In voice mode the reply is synthesized back to speech (Google
> Cloud TTS when configured, OpenAI TTS otherwise).
>
> **Render:** inline (GitHub/VS Code) or <https://mermaid.live>; high-res export:
> [`sequence-diagram.png`](sequence-diagram.png).

---

## 6. Deployment Diagram

```mermaid
%%{init: {'theme':'base','flowchart': {'curve':'basis','nodeSpacing':70,'rankSpacing':95,'htmlLabels':true,'padding':14}, 'themeVariables': {'fontSize':'15px','fontFamily':'Segoe UI, Roboto, Arial, sans-serif','edgeLabelBackground':'#ffffff'}}}%%
flowchart TB
  classDef frontend fill:#e7ecf1,stroke:#2f3d4d,stroke-width:1.5px,color:#1f2a38;
  classDef backend  fill:#f3e9da,stroke:#b8946c,stroke-width:1.5px,color:#1f2a38;
  classDef db       fill:#e4ece6,stroke:#3f7355,stroke-width:1.5px,color:#1f2a38;
  classDef external fill:#f1e4dd,stroke:#b06848,stroke-width:1.5px,color:#1f2a38;

  subgraph CLIENT["«device» User Device"]
    BR["<b>Web Browser</b><br/>React SPA (built bundle)<br/>JWT kept in storage"]:::frontend
  end

  subgraph WEB["«node» Static Web Host"]
    SPA["<b>Nginx / static hosting</b><br/>serves index.html + JS / CSS"]:::frontend
  end

  subgraph APP["«container» Application Server — Docker"]
    API["<b>Uvicorn + FastAPI</b><br/>Python 3.11, port 8000<br/>Alembic migrations, ffmpeg"]:::backend
  end

  subgraph DBN["«node» Database Server"]
    PG[("<b>PostgreSQL</b> + pgvector<br/>port 5432")]:::db
  end

  subgraph CACHEN["«node» Cache Server"]
    RDS[("<b>Redis</b><br/>port 6379")]:::db
  end

  subgraph CLOUD["«cloud» External AI Services"]
    OAI["<b>OpenAI API</b><br/>Chat, Embeddings, Whisper, TTS"]:::external
    GT["<b>Google Cloud</b><br/>Text-to-Speech"]:::external
  end

  BR -->|"HTTPS, load app"| SPA
  BR -->|"HTTPS, REST /api<br/>Bearer JWT"| API
  API -->|"TCP 5432, SQL (asyncpg)"| PG
  API -->|"TCP 6379, cache"| RDS
  API -->|"HTTPS"| OAI
  API -->|"HTTPS, REST"| GT

  linkStyle default stroke:#4a5568,stroke-width:1.2px
  style CLIENT fill:#f7f9fb,stroke:#4d6b80,stroke-width:2px
  style WEB    fill:#f7f9fb,stroke:#2f3d4d,stroke-width:2px
  style APP    fill:#fbf6ee,stroke:#b8946c,stroke-width:2px
  style DBN    fill:#f1f7f3,stroke:#3f7355,stroke-width:2px
  style CACHEN fill:#f1f7f3,stroke:#3f7355,stroke-width:2px
  style CLOUD  fill:#f9efe9,stroke:#b06848,stroke-width:2px
```

> Physical/runtime view. The **React SPA** is built to static files and served to the
> browser; the browser then calls the **FastAPI** application (containerised with Docker
> — Uvicorn, Python 3.11, port 8000, runs Alembic migrations on start) over **HTTPS/REST**
> with a Bearer JWT. The app server talks to **PostgreSQL + pgvector** (TCP 5432, async
> `asyncpg`) for data and vector search, **Redis** (TCP 6379) for the embedding cache,
> and reaches **OpenAI** and **Google Cloud TTS** over HTTPS. Node stereotypes:
> `«device»` (client hardware), `«container»` (Docker), `«node»` (server host),
> `«cloud»` (third-party SaaS).
>
> *Dev note:* in development the SPA runs on the Vite dev server, which proxies `/api`
> to `http://localhost:8000`, so the Static Web Host and Application Server are the two
> local dev processes; in production they deploy as separate hosts (or the SPA on a CDN).
>
> **Render:** inline (GitHub/VS Code) or <https://mermaid.live>; high-res export:
> [`deployment-diagram.png`](deployment-diagram.png).

---

## 7. Data Flow Diagram (DFD)

Notation: **rectangles** = external entities, **circles** = processes (numbered),
**cylinders** = data stores. Colours follow the architecture palette.

### 7.1 Context Diagram (Level 0)

```mermaid
%%{init: {'theme':'base','flowchart': {'curve':'basis','nodeSpacing':70,'rankSpacing':95,'htmlLabels':true,'padding':14}, 'themeVariables': {'fontSize':'15px','fontFamily':'Segoe UI, Roboto, Arial, sans-serif','edgeLabelBackground':'#ffffff'}}}%%
flowchart TB
  classDef entity   fill:#eef1f4,stroke:#4d6b80,stroke-width:1.5px,color:#1f2a38;
  classDef process  fill:#f3e9da,stroke:#b8946c,stroke-width:1.5px,color:#1f2a38;
  classDef external fill:#f1e4dd,stroke:#b06848,stroke-width:1.5px,color:#1f2a38;

  U["User<br/>(Student, Professor, HoD,<br/>Dean, Admin)"]:::entity
  P0(("0<br/>Smart University<br/>Assistant")):::process
  OAI["OpenAI"]:::external
  GT["Google Cloud TTS"]:::external

  U -->|"login, questions, registration,<br/>grades, announcements, audio"| P0
  P0 -->|"pages, schedules, grades,<br/>AI answers, spoken replies"| U
  P0 -->|"chat prompt, query text,<br/>speech audio"| OAI
  OAI -->|"completions, embeddings,<br/>transcripts"| P0
  P0 -->|"reply text"| GT
  GT -->|"speech audio (MP3)"| P0

  linkStyle default stroke:#4a5568,stroke-width:1.2px
```

### 7.2 Level 1 DFD

```mermaid
%%{init: {'layout':'elk','theme':'base','flowchart': {'htmlLabels':true}, 'themeVariables': {'fontSize':'14px','lineColor':'#4a5568','edgeLabelBackground':'#ffffff'}}}%%
flowchart TB
  classDef entity   fill:#eef1f4,stroke:#4d6b80,stroke-width:1.5px,color:#1f2a38;
  classDef process  fill:#f3e9da,stroke:#b8946c,stroke-width:1.5px,color:#1f2a38;
  classDef store    fill:#e4ece6,stroke:#3f7355,stroke-width:1.5px,color:#1f2a38;
  classDef external fill:#f1e4dd,stroke:#b06848,stroke-width:1.5px,color:#1f2a38;

  U["User<br/>(by role)"]:::entity
  OAI["OpenAI"]:::external
  GT["Google TTS"]:::external

  P1(("1.0<br/>Authenticate<br/>& authorize")):::process
  P2(("2.0<br/>Course<br/>registration")):::process
  P3(("3.0<br/>Academic<br/>management")):::process
  P4(("4.0<br/>AI assistant<br/>(chat + RAG)")):::process
  P5(("5.0<br/>Voice<br/>processing")):::process
  P6(("6.0<br/>Announcements<br/>& knowledge base")):::process
  P7(("7.0<br/>Administration")):::process

  D1[("D1 Users & Profiles")]:::store
  D2[("D2 Courses, Sections, Schedules")]:::store
  D3[("D3 Enrollments & Grades")]:::store
  D4[("D4 Attendance")]:::store
  D5[("D5 Announcements")]:::store
  D6[("D6 Knowledge Base (vectors)")]:::store
  D7[("D7 Conversations")]:::store
  D8[("D8 Financial Records")]:::store

  %% Auth
  U -->|credentials| P1
  P1 -->|verify| D1
  P1 -->|JWT, roles| U

  %% Registration
  U -->|course cart| P2
  D2 -->|offerings, prerequisites| P2
  D8 -->|financial hold| P2
  P2 -->|enrolment| D3
  P2 -->|confirmation| U

  %% Academic management
  U -->|grades, attendance, exams, materials| P3
  P3 -->|grades| D3
  P3 -->|attendance| D4
  P3 -->|exams, materials| D2
  P3 -->|rosters, summaries| U

  %% AI assistant
  U -->|question| P4
  D7 -->|history| P4
  P4 -->|save turn| D7
  D6 -->|similar chunks| P4
  D1 -->|profile data| P4
  D3 -->|grades, GPA| P4
  D2 -->|courses, exams| P4
  D5 -->|announcements| P4
  P4 -->|prompt, query| OAI
  OAI -->|answer, embeddings| P4
  P4 -->|answer + sources| U

  %% Voice
  U -->|speech / play request| P5
  P5 -->|audio| OAI
  OAI -->|transcript| P5
  P5 -->|reply text| GT
  GT -->|MP3 audio| P5
  P5 -->|text in / out| P4
  P5 -->|spoken reply| U

  %% Announcements & knowledge base
  U -->|post announcement, upload docs| P6
  P6 -->|announcements| D5
  P6 -->|embeddings| D6
  P6 -->|confirmation| U

  %% Administration
  U -->|manage users / catalog| P7
  P7 -->|users| D1
  P7 -->|courses, sections, semesters| D2
  P7 -->|result| U
```

> **Context (Level 0)** treats the whole system as one process exchanging data with the
> users and the two external AI providers. **Level 1** breaks it into seven processes —
> authentication, course registration, academic management (grades / attendance / exams
> / materials), the AI assistant (chat + RAG), voice processing, announcements &
> knowledge-base ingestion, and administration — reading from and writing to eight data
> stores. Note how **4.0 AI assistant** reads many stores (profiles, grades, courses,
> announcements, the vector knowledge base, and conversation history) because the agent's
> tools pull from across the system, and **5.0 Voice** wraps **4.0** (speech in → chat →
> speech out).
>
> **Render:** inline (GitHub/VS Code) / <https://mermaid.live>; high-res exports:
> [`dfd-context.png`](dfd-context.png) and [`dfd-level1.png`](dfd-level1.png).
