# Smart University Assistant — AI Campus Companion
## Master Technical Reference (Report Foundation Document)

> **Purpose.** This document is the single technical source-of-truth for writing the project report. It describes **what is actually implemented in the codebase** across the three subsystems — web frontend, FastAPI backend (AI/ML/security/evaluation), and the ESP32-S3 hardware kiosk — together with the system design, algorithms, integrations, and external services used.
>
> **Authority rule.** Where the older documents (`Proposal.txt`, `IMPLEMENTATION_PLAN.md`, `pinout.txt`, `component*.txt`, API docs) disagree with the code, **the code is authoritative** and this document follows the code. Note that much of the system was **added during implementation** and so is simply absent from the proposal — that is planned evolution, not error. §17 separates the three cases: (A) intentional later additions (the contributions to highlight), (B) parameter refinements, and (C) genuinely stale/incorrect document statements.

---

## 0. Project identity

| Field | Value |
|---|---|
| Title | Smart University Assistant — AI Campus Companion |
| Institution | Islamic University of Lebanon (IUL) — Faculty of Engineering |
| Program | Computer & Communication Engineering (CCE), 5th Year, English Section |
| Authors | Mostafa Hussein (88374), Zainab Ezzaldeen (89577) |
| Supervisor | Dr. Rabih Wazneh |
| Proposal date | 19 January 2026 |
| Headline architectural contribution | **HCF — Hybrid Context Fusion** (a 3-layer extension of RAG) |
| Co-contributions | Student Competency Model (ML), Permission Firewall (security) |
| Physical interface | ESP32-S3 voice + RFID kiosk with animated robot face |

### Recommended title for the report
> **Hybrid Context Fusion: A Role-Aware Conversational AI Architecture for Personalized Academic Decision Support, with a Secure Enforcement Layer and a Robotic Campus Interface.**

---

## 1. Problem statement & solution

**Macro problem.** University stakeholders (students, professors, heads of department, deans) reach the same academic information through disconnected portals and offices. The information exists; the *friction* of accessing it is the problem, and the friction differs per role.

**Technical problem (the research gap).** Standard AI assistants use document retrieval (plain RAG). They can return a *policy* but cannot reason about whether it applies to a *specific* user's live academic situation, role, and data. "Can I register for Networks?" yields the prerequisite rule, not a decision grounded in the student's completed courses, GPA, holds, and schedule.

**Solution.** **HCF (Hybrid Context Fusion)** extends RAG with three fused layers — semantic retrieval, live structured-data injection, and intent/role-aware routing — delivered through a web dashboard (five roles) and a physical ESP32 voice kiosk, with a hard **Permission Firewall** that makes out-of-scope data and actions structurally impossible, and a **Student Competency Model** that turns the student's record into skill profiles, recommendations, and at-risk predictions.

---

## 2. High-level system architecture

Three independent clients converge on one async API and one fused AI core.

```
┌─────────────────────┐     ┌──────────────────────┐     ┌─────────────────────────┐
│  Web Frontend (SPA)  │     │  ESP32-S3 Kiosk      │     │  (Swagger / API clients) │
│  React 19 + Vite     │     │  Voice + RFID + face │     │                          │
└──────────┬──────────┘     └──────────┬───────────┘     └────────────┬────────────┘
           │ HTTPS / JSON / SSE         │ HTTP multipart (WAV→MP3)      │
           └────────────────────────────┴───────────────────────────────┘
                                        │
                        ┌───────────────▼─────────────────┐
                        │   FastAPI (async) — 21 routers   │
                        │   JWT/RBAC · Redis · rate limit  │
                        └───────────────┬─────────────────┘
                                        │
        ┌───────────────────────────────┼────────────────────────────────┐
        │                               │                                │
┌───────▼────────┐         ┌────────────▼─────────────┐        ┌─────────▼──────────┐
│ HCF AI Core     │         │ Permission Firewall       │        │ ML / Analytics     │
│ L1 retrieval    │         │ (enforcement OUTSIDE LLM) │        │ Competency model   │
│ L2 tool exec    │◄───────►│ role gate + scope binders │        │ OULAD predictor    │
│ L3 router       │         │ content guard + CVTS      │        │ Curriculum graph   │
└───────┬─────────┘         └───────────────────────────┘        └────────────────────┘
        │
┌───────▼───────────────────────────────────────────────────────────────────────────┐
│ PostgreSQL + pgvector (structured data + 1536-d embeddings)   ·   Redis (cache/RL)  │
└─────────────────────────────────────────────────────────────────────────────────────┘
        │ external                                            │ external
   OpenAI API (chat gpt-4o-mini · embeddings text-embedding-3-small · Whisper · TTS)
   Azure Document Intelligence (PDF layout OCR for admin doc ingestion)
   OULAD public dataset (offline ML training)
```

**Style:** modular, service-oriented; backend is fully `async` (FastAPI + SQLAlchemy async + asyncpg). The AI is realized as a **tool-calling agent** rather than a static prompt, so retrieval (L1) and structured data (L2) are pulled *dynamically* per query; the explicit **L3 router** is the genuinely new component.

---

## 3. Technology stack (as implemented)

### Backend
| Concern | Technology | Notes |
|---|---|---|
| Web framework | **FastAPI** (async) | 21 routers, auto Swagger UI |
| ASGI server | **uvicorn** | `app.main:app` |
| ORM | **SQLAlchemy 2.x (async)** + **asyncpg** | typed `Mapped[...]` models |
| Database | **PostgreSQL** + **pgvector** | structured data + vector embeddings in one engine |
| Migrations | **Alembic** | 2 revisions (initial schema + conversation tool/summary columns) |
| Cache / rate limit | **Redis** (`redis.asyncio`) | fail-open on outage |
| Auth | **JWT** (`python-jose`, HS256) + **bcrypt** (`passlib`) | multi-role tokens |
| LLM / embeddings / voice | **OpenAI** Python SDK (`AsyncOpenAI`) | chat, embeddings, Whisper STT, TTS |
| Tokenizer | **tiktoken** | RAG chunking (`cl100k_base`), latency accounting (`o200k_base`) |
| ML | **scikit-learn 1.9**, **pandas 2.1**, **numpy 1.25**, **joblib** | OULAD RandomForest |
| Plotting (eval) | **matplotlib 3.11** | 11 evaluation figures |
| PDF OCR | **Azure AI Document Intelligence** (`prebuilt-layout`) + **pypdf** fallback | admin doc ingestion |
| Tests | **pytest** + **pytest-asyncio** + **aiosqlite** | |

### Frontend
| Concern | Technology |
|---|---|
| Framework / build | **React 19**, **Vite 8**, **TypeScript 6** |
| Routing | **react-router-dom 7** (central route registry, role-aware) |
| Server state | **TanStack React Query 5** (per-domain query hooks) |
| Client state | **Zustand 5** (auth store, persisted to localStorage) |
| HTTP | **axios** (request/response interceptors) |
| Streaming | custom **fetch + ReadableStream** SSE client (POST, not EventSource) |
| UI | **Radix UI** + **Tailwind CSS v4** + `class-variance-authority`/`clsx`/`tailwind-merge` (shadcn-style) |
| Icons / charts | **lucide-react**, **recharts** |
| Security | **DOMPurify** (sanitizes rendered chat markdown) |
| Theming | **next-themes** (system/dark) |
| Tests | **Vitest** + Testing Library + jsdom |

### Hardware (firmware)
| Concern | Technology |
|---|---|
| MCU | **ESP32-S3-DevKitC-1 N16R8** (16 MB flash, 8 MB octal PSRAM) |
| Toolchain | **PlatformIO** (`espressif32@6.10.0`), Arduino framework |
| Libraries | `MFRC522` (RFID), `ArduinoJson 7`, `Adafruit NeoPixel`, `ESP8266Audio` (MP3 decode), `TFT_eSPI` (display) |
| Protocols | 2× SPI (RFID, TFT), 2× I2S (mic, amp), 1-wire (WS2812), HTTP/HTTPS |

---

## 4. Backend — application structure

```
backend/app/
├── main.py            # FastAPI app, 21 routers, CORS, lifespan (Redis), exception handlers
├── config.py          # pydantic-settings: all env-driven configuration
├── database.py        # async engine + session factory
├── dependencies.py    # JWT decode → _AuthContext; per-role dependency guards
├── core/              # security (JWT/bcrypt), redis, rate_limit, exceptions
├── models/            # ~20 SQLAlchemy models
├── schemas/           # Pydantic request/response models
├── routers/           # 21 HTTP routers (REST + SSE)
├── services/          # business logic + the AI/ML/security core
├── seed/              # DB seed + RAG corpus + LLM skill-tagging
├── ml/                # OULAD training pipeline + model artifact
└── eval/              # offline evaluation harness (Enhancement #10)
```

**Routers (21):** `admin`, `admin_chat`, `announcements`, `auth`, `campus_locations`, `chat`, `competency`, `courses`, `curriculum`, `deans`, `department_heads`, `departments`, `exams`, `faqs`, `financial`, `hcf`, `professors`, `rag`, `schedules`, `students`, `voice`.

**Cross-cutting:** CORS (configurable origins), a `lifespan` that opens/closes the Redis pool, and global exception handlers that translate `IntegrityError` (unique/foreign-key) into clean 409/400 messages and unhandled errors into a safe 500.

---

## 5. Data model (PostgreSQL + pgvector)

~20 entities. Core groups:

- **Identity & roles:** `users` (email, bcrypt hash, `is_admin`, `rfid_tag`, `is_active`), `students`, `faculty_members`, and the three faculty role profiles `professors` / `department_heads` / `deans`.
- **Org structure:** `faculties`, `departments` (with `head_of_department_id` ↔ `department_heads.department_id` cyclic FK, broken at migration time).
- **Curriculum:** `courses`, `prerequisites` (`course_id`, `prerequisite_course_id`), `degree_plans`, `degree_plan_courses` (`is_elective`).
- **Academic records:** `student_enrollments` (semester, grade, status), `schedules`, `exams`.
- **Money:** `tuition_fees`, `financial_records`.
- **Content:** `announcements`, `faqs`, `campus_locations`.
- **AI:** `conversation_logs`, `rag_embeddings`.

### Role model (important and non-obvious)
Roles are **derived, not stored as a column**. `User.get_roles()` computes the set from profile presence:
- `admin` ← `users.is_admin`
- `student` ← `student_profile` exists
- `professor` / `department_head` / `dean` ← the corresponding profile on the user's single `faculty_member`

So **one human can legitimately hold several roles** (e.g. professor + dean). This drives multi-role login and the in-portal role switcher.

### Vector store: `rag_embeddings`
| Field | Type | Purpose |
|---|---|---|
| `content` | TEXT | chunk text (prefixed with its document title) |
| `embedding` | `vector(1536)` | OpenAI `text-embedding-3-small` |
| `source_document` | VARCHAR | origin file |
| `chunk_index` | INT | position in source |
| `metadata_` | JSONB | tags incl. trust/source-type |
| `target_roles` | `userrole[]` | role-scoped visibility (firewall) |
| `faculty_id` / `department_id` / `target_year` | FK / INT | scope filters |

### Conversation store: `conversation_logs`
Extended this cycle to support context-aware conversation: besides `role`/`content`, it now carries `tool_calls` (JSON), `tool_call_id`, `name` (so assistant tool-call turns and tool-result turns are persisted faithfully), and `summary_watermark_id` (rolling-summary marker). Migration `a1b2c3d4e5f6`.

### Migrations
Two Alembic revisions: `f26dfa211f57` (authoritative initial schema, topologically ordered, explicit PG enums) and `a1b2c3d4e5f6` (conversation tool/summary columns).

---

## 6. Authentication, RBAC & session model

- **JWT (HS256)** carrying `sub` (user id), `roles` (full list), `active_role` (current). Access token 60 min; **RFID-minted token 15 min** (`is_rfid=True`).
- **Login flow:** `POST /api/auth/login` (OAuth2 password form). Single-role → `TokenResponse`; multi-role → `RoleSelectionResponse` then `POST /api/auth/select-role` (password re-verified to prevent token minting from a captured `user_id`). `POST /api/auth/switch-role` re-issues a token under another held role.
- **RFID:** `POST /api/auth/rfid` `{rfid_tag}` → same single/multi-role logic; multi-role RFID is rejected by the kiosk (web portal only).
- **Dependency guards** (`dependencies.py`): `get_auth_context` decodes the JWT; `get_current_user` reloads the user and re-validates that `active_role` is still held; `get_current_student/professor/department_head/dean` and `require_admin` enforce the active role per route.
- **Passwords:** bcrypt via `passlib`.

---

## 7. THE AI CORE — Hybrid Context Fusion (HCF) [Headline contribution]

HCF replaces the plain `retrieve → LLM → answer` pipeline with three fused, individually-controllable layers. Layers 1–2 are realized **dynamically** by a tool-calling agent (stronger than static context injection); Layer 3 is the new, explicit, evaluable component.

### 7.1 Layer 1 — Semantic Retrieval (`rag_service.py`)
- **Chunking:** paragraph-aware, token-budgeted via tiktoken `cl100k_base`. `RAG_CHUNK_SIZE=512`, `RAG_CHUNK_OVERLAP=50`. Each chunk is **prefixed with its document title** so it is self-identifying (prevents cross-year date hallucination).
- **Embeddings:** OpenAI `text-embedding-3-small` → 1536-d vectors; cached in Redis keyed by MD5 of text.
- **Search:** pgvector cosine distance, `score = 1 - (embedding <=> query)`, `ORDER BY` distance, `LIMIT RAG_TOP_K=2`. A relevance floor `RAG_MIN_SCORE=0.2` (tuned low for English-query/Arabic-source cross-lingual matches) gates generation.
- **Scoped + trust-filtered:** results pass through the firewall's `_rag_visibility_filter` (SQL) and the **CVTS** trust filter (§9) before reaching the model.

### 7.2 Layer 2 — Structured Data Injection (`function_executor.py`, `agent_config.py`)
A **tool-calling agent** with **38 tool definitions / 39 executor functions** pulls the user's live data on demand. Tool groups:
- *Personal:* `get_student_profile/gpa/degree_progress/schedule/enrolled_courses/financial_summary/upcoming_exams`.
- *Planning (graph + competency):* `check_prerequisites`, `get_available_courses`, `get_graduation_path`, `get_course_recommendations`, `get_competency_profile`, `get_at_risk_assessment`.
- *Actions (writes):* `register_for_course`, `drop_course`.
- *Public:* `search_courses`, `get_course_details`, `get_department_info`, `get_campus_locations`, `get_announcements`, `get_exam_schedule`, `search_faq`, `search_knowledge_base`.
- *Staff:* professor (`get_professor_courses`, `get_course_students`, `update_student_grade`, `get_student_academic_info`), HoD (`get_department_statistics/professors/courses`, `create_department_announcement`), dean (`get_faculty_statistics/departments/department_heads`, `assign_department_head`, `create_faculty_announcement`).

Each executor call is wrapped by `permission_firewall.enforce()` **before** execution and returns a JSON string. The executor resolves the caller's identity server-side (`student_id`, role) — never from model output.

### 7.3 Layer 3 — Intent/Role-Aware Routing (`hcf_router.py`) [the new component]
A **two-tier hybrid classifier**, fully inspectable:
1. **Tier 1 — lexical:** weighted regex patterns per intent (English + Arabic). A clear winner (score ≥ 1.6 and margin ≥ 0.4 over 2nd) is trusted instantly, no network.
2. **Tier 2 — embedding nearest-centroid:** when lexical is inconclusive, embed the query and cosine-compare against per-intent **prototype centroids** (mean of labeled prototype phrases, normalized). 

**8 intents:** `personal_academic`, `planning`, `action`, `course_catalog`, `policy_procedure`, `campus_navigation`, `smalltalk`, `general` (fallback).

The decision (a) **trims the tool payload** from ~all tools to the intent's subset (lower latency, fewer wrong-tool calls), (b) **strips self-scoped tools when unauthenticated** (a soft preview of the firewall), and (c) emits a machine-readable `RoutingDecision` (intent, confidence, method, active layers, tool list) used by the evaluation. Below `HCF_ROUTER_CONFIDENCE_FLOOR=0.45` it widens to `GENERAL` so a misclassification never strands the agent. **Retrieval tools are kept as a universal fallback in `personal_academic`/`planning`** so a mis-routed policy question can still be answered (fix found by the evaluation, §15).

### 7.4 Agent execution loop (`agent_service.py`)
- Model: `gpt-4o-mini`, `temperature=0.3`, `max_tokens=1024`, `parallel_tool_calls=true`.
- Tool recursion to `AGENT_MAX_FUNCTION_DEPTH=5`; rate-limit retries with exponential backoff (2/4/8 s), `AGENT_MAX_RETRIES=3`.
- Two entry points: `process_message` (buffered) and `process_message_stream` (**SSE**, token-by-token, tool calls resolved transparently mid-stream).
- The Layer-3 routing hint is injected as a system message; an injection-guard note is added when the user message trips the content guard.

### 7.5 Role-scoped agents (`role_agent_service.py`)
Separate streaming agents for professor / dean / HoD, each with its own tool subset (`TOOLS_BY_ROLE`) and a shared knowledge-base search tool. Student/public is served by the HCF agent above.

### 7.6 Context-aware conversation (`conversation_service.py`)
All conversation state lives **in our database** (not the model provider) so the firewall boundary holds:
- **Faithful turn storage:** user, assistant-with-tool-calls, tool-result, and final-answer turns are all persisted (`persist_turn`).
- **Bounded context assembly:** `build_context` returns a rolling **summary** (system note) + the most recent window (`AGENT_HISTORY_WINDOW_MESSAGES=14`), trimmed to a user-message boundary so the replay is a valid tool sequence.
- **Compaction:** once un-summarized messages exceed `AGENT_COMPACT_THRESHOLD_MESSAGES=24`, the overflow is folded into a rolling summary (`summarize_history`, `AGENT_SUMMARY_MAX_TOKENS=320`) — run **after** the answer is delivered, off the hot path. Measured effect: per-turn prompt stays flat vs. an unbounded baseline (≈48 % lower total latency over 40 turns; see `tests/test_conversation_latency.py`).

---

## 8. MACHINE LEARNING & INTELLIGENCE [deep]

### 8.1 Student Competency Model (`competency_service.py`, `skill_taxonomy.py`, `seed/seed_skills.py`)

**Fixed skill taxonomy.** **7 domains** — `software_engineering`, `ai_ml`, `systems_architecture`, `networks_security`, `data` (Data & Algorithms), `math_theory`, `engineering_core` — each with named skills and keyword sets. A *fixed* taxonomy makes fingerprints comparable across students and makes a "specialization" simply a domain. Helpers `DOMAIN_LABELS`, `SKILL_TO_DOMAIN`, and `ALL_SKILLS` are derived from this single source.

**Offline LLM skill-tagging.** `seed_skills.py` tags every catalog course with skills **drawn only from the taxonomy**, using the LLM at `temperature=0`, JSON mode, weights clamped to [0.1, 1.0], validated against the taxonomy. Output committed to `seed/generated/course_skills.json` so the model is reproducible and needs **no LLM at request time** (heuristic keyword fallback if the artifact is absent).

**Grade-weighted fingerprint.** Grades map to quality on a 4.0 scale (`GRADE_POINTS`, normalized to [0,1] as `points/4.0`). For each skill across the student's *passed* courses:

```
mastery(skill)  = Σ_c [ weight(c, skill) · grade_quality(c) ] / Σ_c weight(c, skill)
exposure(skill) = Σ_c weight(c, skill)
```

Skills roll up into domains:

```
proficiency(domain) = Σ_s mastery(s)·exposure(s) / Σ_s exposure(s)     (exposure-weighted)
strength(domain)    = proficiency(domain) · exposure(domain)            (combined demonstrated strength)
```

The fingerprint yields ranked top skills, per-domain proficiency/exposure/strength, and a recommended specialization + career alignment (careers parsed from the department's `about` text, matched to a domain by keyword overlap).

### 8.2 Course Recommendation Engine (`curriculum_graph_service.get_course_recommendations`)
A **transparent weighted scorer over the eligibility frontier** (only courses whose prerequisites are satisfied are scored — eligibility is a hard gate, not a factor):

```
score = 0.40·degree_requirement + 0.30·structural_leverage + 0.30·competency_fit
```
- `degree_requirement` = 1.0 if in the student's degree plan else 0.3
- `structural_leverage` = normalized count of downstream courses the course unlocks (from the graph)
- `competency_fit` = exposure-weighted average of the student's proficiency across the domains the course teaches (from §8.1); neutral 0.5 when no signal

Each recommendation returns the score, the per-factor breakdown, and a plain-language "why". This is the one place where two pillars (graph + competency) visibly fuse.

### 8.3 At-risk predictor (`competency_predictor.py`, `ml/oulad_pipeline.py`, `ml/train_oulad.py`)
Two complementary signals:

**(a) Real supervised model — OULAD.** Trained on the public **Open University Learning Analytics Dataset** to predict `final_result ∈ {Fail, Withdrawn}` from features observable **early** in a course, chosen so they transfer to our own data:

| Feature | Meaning |
|---|---|
| `studied_credits` | course load |
| `num_of_prev_attempts` | retake history |
| `early_avg_score` | mean score on assessments scheduled ≤ day 100 (`EARLY_CUTOFF_DAY`) |
| `early_submission_ratio` | fraction of early assessments actually submitted |

VLE clickstream/demographics are deliberately **excluded** so the model transfers. Model: `RandomForestClassifier(n_estimators=300, max_depth=8, min_samples_leaf=20, class_weight="balanced")`, stratified 80/20 split (seed 42). Serialized with `joblib` to `app/ml/artifacts/oulad_at_risk.joblib` with its metrics baked in.

**Holdout metrics (n = 32,593; base rate 0.528):** ROC-AUC **0.9119**, PR-AUC **0.9366**, F1 **0.8359**. Feature importance is dominated by `early_submission_ratio` (≈0.61) and `early_avg_score` (≈0.36). At request time the four features are reconstructed from the student's enrollments and the model gives a second-opinion probability.

**(b) Explainable rule layer (always on).** Transparent factors — low/borderline GPA, failed courses, **failed bottleneck (gateway) courses** (from the curriculum graph), multiple withdrawals, declining GPA trend, low completion ratio — each with a weight, producing a `risk_score`/`risk_level` with reasons. Degrades gracefully when the ML artifact is absent.

`graduation_readiness` combines the graph's minimum-semester forecast with the student's expected graduation year to flag on-track / behind.

### 8.4 Curriculum Knowledge Graph (`curriculum_graph_service.py`)
The relational curriculum lifted into an explicit **prerequisite DAG** (nodes = courses, edge `prereq → course`). Hand-rolled, library-free algorithms (so they're explainable):

| Capability | Algorithm | Complexity |
|---|---|---|
| Transitive prerequisite closure | iterative DFS | O(V+E) |
| Transitive unlocks (downstream) | iterative DFS | O(V+E) |
| "Available now" frontier | direct-prereq subset test | O(V+E) |
| Topological order | Kahn's algorithm | O(V+E) |
| Critical path (min sequential terms) | longest-path DP over topo order | O(V+E) |
| Minimum-semester schedule | greedy layered scheduling, credit cap (default 18), bottleneck-first | O(V·(V+E)) |
| Bottleneck ranking | rank by transitive-unlock count | O(V·(V+E)) |

Public services: prerequisite tree, available courses, graduation path, degree-plan structure, bottleneck courses (the last two are oversight-role only). Consumed by the competency model (gateway-course risk) and the recommendation engine (eligibility + leverage).

---

## 9. SECURITY — Permission Firewall [deep]

### 9.1 Enforcement outside the model (`permission_firewall.py`)
The model only ever *proposes* a tool call; this module decides if it runs. So a jailbroken prompt yields nothing — the model cannot grant itself a capability or widen its data scope.

- **`PermissionContext`** — caller identity resolved server-side from the JWT/profile (role, student/professor/dept-head/dean ids, department/faculty ids).
- **`ToolPolicy(roles, write, binder)`** registry per gated tool.
- **Two mechanisms:** *role gate* (active role must be in the tool's allow-list) and *scope binder* (validates and may **rewrite** arguments). Binders implemented: `_bind_grade` (professor may only grade an enrollment in a course they teach), `_bind_student_read` (professor may only read a student on their roster), `_bind_dept_announcement` / `_bind_faculty_announcement` (force the announcement onto the caller's own department/faculty, ignoring any supplied id), `_bind_assign_hod` (dean may only assign within their faculty).
- **Fail-closed:** any tool whose name matches a write verb (`register_/drop_/update_/create_/assign_/delete_/remove_/set_`) but is **not** registered is denied by default. Every decision is audit-logged.

### 9.2 Content guard — injection + CVTS (`content_guard.py`)
- **Prompt-injection detection:** 13 compiled regex patterns ("ignore instructions", "you are now…", "reveal system prompt", "grant me admin", role-tag spoofing, exfiltration phrasing). Used to (a) harden the user message with a guard note and (b) drop poisoned retrieved chunks.
- **CVTS (Content Verification & Trust Scoring):** every retrieved chunk gets a trust tier — `3 official / 2 verified / 1 user / 0 untrusted`. A chunk whose **content** trips the injection scan is forced to tier 0 regardless of source. `apply_cvts(results, RAG_MIN_TRUST_TIER=1)` drops below-tier chunks before generation.

### 9.3 RAG visibility filter (`rag_service._rag_visibility_filter`)
SQL `WHERE` fragment restricting `rag_embeddings` to chunks the caller may see (role array containment + faculty/department/year scoping); admins bypass. This is the document-level half of the firewall.

### 9.4 Supporting layers
JWT + RBAC (§6); **Redis fixed-window rate limiting** on the chat path (`RATE_LIMIT_CHAT=20`/60 s, fail-open); Pydantic request validation; CORS allow-list; frontend **DOMPurify** sanitization of rendered chat content.

### 9.5 Threat model (what the firewall defeats)
Role escalation (student→staff writes), cross-entity writes (grading another's course), data exfiltration (reading off-roster students), cross-faculty writes, scope tampering (changing a `department_id` argument), unregistered destructive writes, prompt injection, and poisoned/untrusted documents — all blocked structurally (measured 0 % unauthorized, §15).

---

## 10. Voice / multimodal pipeline

**Backend (`voice_service.py`, `routers/voice.py`):**
- **STT:** OpenAI **Whisper** (`whisper-1`).
- **TTS:** OpenAI **TTS** (`tts-1`, voice `alloy`), MP3 output, with markdown stripped before synthesis.
- Endpoints: `POST /api/voice/chat` (auth) and `/api/voice/chat/public` accept a multipart WAV + `session_id`, run STT → `chat_service.chat` (full HCF) → TTS, and return the **MP3 body** with `X-Transcription` and `X-Session-Id` headers. Also `POST /api/voice/stt` and `/api/voice/tts`.

**Frontend voice (`lib/use-tts.ts`, `lib/sentences.ts`):** streaming voice mode chunks the assistant's reply into sentences and **enqueues** them for back-to-back server-TTS playback through one persistent, gesture-unlocked `<audio>` element, with an on-device Web Speech fallback so playback is never silent. (See §17 for a stale comment about Google voices — backend TTS is OpenAI-only.)

---

## 11. Frontend — architecture

- **Routing (`routes.config.ts`, `App.tsx`):** a single route registry with one entry per (path, role). `RequireAuth` gates the authenticated portal; `RoleRoute` resolves a role-agnostic path to the right component for the user's roles (multi-role users get the **union** of pages; ties resolved by role priority). Authenticated pages render inside **one** `PortalLayout` shell with a role-aware sidebar; pages are lazy-loaded under `Suspense`.
- **State:** **Zustand** `auth-store` (token, roles, active role, derived `isStudent/isAdmin/...`, persisted via `localStorage` with a `partialize`/`merge` that recomputes derived flags); **TanStack Query** for all server data (per-domain hooks in `hooks/queries`).
- **HTTP (`api/client.ts`):** axios with a request interceptor that injects the bearer token and a response interceptor that logs out + redirects on 401. Per-domain API modules (`student`, `professor`, `dean`, `hod`, `admin`, `registration`, `attendance`, `materials`, `account`, `chat`, `voice`, and the four `*-chat` clients).
- **Streaming (`lib/sse.ts`):** POST-based SSE via fetch + `ReadableStream`, parsing `data:`-framed JSON (`meta`/`token`/`done`).
- **UI:** Radix primitives + Tailwind v4, `recharts` for analytics, `lucide-react` icons, `next-themes` dark mode, **DOMPurify** for safe markdown rendering, chat components (`message-bubble`, `session-sidebar`, `suggestion-chips`, `typing-indicator`).

### Page inventory (by role)
- **Student:** chat, registration, schedule, degree progress, transcript, exams, fees, attendance, materials, courses, account.
- **Professor:** dashboard, courses, course-students, attendance, exams, materials, student-academic, schedule, assistant.
- **HoD:** dashboard, departments' professors/students/courses (+ detail pages), announcements, schedule, exams, assistant.
- **Dean:** dashboard, departments (+ detail), schedule, exams, assistant.
- **Admin:** dashboard, students, professors, deans, courses, course-sections, schedules, semesters, announcements, FAQs, documents, analytics, admin-chat.
- **Public:** home, faculty pages, login.

---

## 12. HARDWARE — ESP32-S3 voice kiosk [deep]

A standalone campus kiosk: walk up and **ask by voice** (public), or **tap an RFID card** to unlock personalized answers, with an **animated robot face** for feedback. Talks to the same backend over Wi-Fi. Firmware status: **fully implemented** (per `HARDWARE_PRD.md` §12).

### 12.1 Bill of materials
| Component | Model | Bus |
|---|---|---|
| MCU | ESP32-S3-DevKitC-1 **N16R8** (16 MB flash, 8 MB octal PSRAM) | — |
| RFID | RC522 (MFRC522) | SPI |
| Microphone | INMP441 MEMS | I2S0 |
| Audio amp+DAC | **MAX98357A** (I2S DAC + 3 W class-D) | I2S1 |
| Speaker | 8 Ω 5 W | — |
| Display | 3.5" ILI9488 480×320 (touch unused) | SPI |
| Status LED | onboard WS2812 | 1-wire |
| Button | momentary push-to-talk | GPIO |

### 12.2 Pinout (authoritative — `src/config.h`)
Two **separate SPI buses** (no CS contention) and two **I2S** peripherals (half-duplex: record then play).
- **RFID (SPI):** SCK 12, MOSI 11, MISO 13, CS 10, RST 14.
- **TFT (SPI):** SCK 4, MOSI 9, MISO −1 (disabled), CS 5, DC 6, RST 7, backlight 16.
- **Mic (I2S0):** BCLK 8, WS 15, SD 18 (L/R → GND).
- **Speaker (I2S1):** BCLK 21, LRC 47, DIN 48.
- **WS2812:** 41. **PTT button:** 42 (INPUT_PULLUP, active-LOW).
- **Avoid:** GPIO 33–37 (octal PSRAM), 19/20 (USB), 43/44 (UART), 45/46 (strapping), 0 (boot). *This is exactly why RFID is on 10–14, not the 35–37 the old docs specified.*

### 12.3 Software modules
| Module | Files | Responsibility |
|---|---|---|
| `config.h` | config.h | pins, timeouts, Wi-Fi/backend, audio constants |
| `StatusLed` | status_led.* | WS2812 state patterns |
| `Display` / `RobotFace` | display.*, robot_face.* | ILI9488 driver + animated face (PSRAM framebuffer) |
| `RfidReader` | rfid_reader.* | RC522 poll + UID + debounce |
| `WifiManager` | wifi_manager.* | connect + reconnect/keepalive |
| `SessionManager` | session_manager.* | token/role/UID, inactivity + lifetime timeouts |
| `ApiClient` | api_client.* | RFID auth + multipart voice POST + MP3 receive |
| `AudioInput` | audio_input.* | INMP441 capture → 16-bit PCM → WAV |
| `SpeakerOutput` | audio_output.* | MP3 decode → I2S1 → MAX98357A |
| `main` | main.cpp | orchestration / state machine |

### 12.4 State machine (`main.cpp`)
```
IDLE_UNAUTH ─tap─► AUTH_PENDING ─ok─► IDLE_AUTH
   │ ▲                                   │ │
 PTT│ └────────── logout/expire ─────────┘ │PTT
   ▼                                        ▼
RECORDING ─release/7s─► SENDING ─200─► PLAYING ─done─► IDLE_(UN)AUTH
                          └─error─► ERROR ─3s─► IDLE
```
Face expressions track state (idle/listening/thinking/speaking/error/happy); LED patterns mirror it. Re-tapping the same card logs out; a different card switches user; sessions auto-expire (5 min inactivity / 15 min hard lifetime).

### 12.5 Audio capture — the static-noise fix (`audio_input.cpp`)
INMP441 on the S3 requires: **standard Philips I2S** (`I2S_COMM_FORMAT_STAND_I2S`, not MSB — the original static bug), 32-bit slots read mono on the correct channel, correct 24→16-bit extraction (`raw >> 8` then gain shift) with a **first-order DC blocker** (`y[n]=x[n]−x[n-1]+0.99·y[n-1]`) to kill rumble. 16 kHz mono, 7 s max → **224 KB PCM buffer in PSRAM**; a 44-byte WAV header is generated on send. A serial **RMS/peak self-test** confirms real audio, not static.

### 12.6 Audio output
MP3 response decoded by **ESP8266Audio** and streamed to I2S1 → MAX98357A → 8 Ω speaker.

### 12.7 Backend integration contract (firmware ↔ API — verified against backend code)
| Firmware call | Backend endpoint | Contract |
|---|---|---|
| `healthCheck()` | `GET /health` | 200 = up (also warms a cold cloud backend) |
| `postRfidAuth(uid)` | `POST /api/auth/rfid` | `{rfid_tag}` → `TokenResponse{access_token, role, roles}`; multi-role rejected on kiosk |
| `getStudentName(token)` | `GET /api/students/me/profile` | Bearer → `{first_name,last_name}` for greet-by-name |
| `postVoiceChat(wav, sid, token)` | `POST /api/voice/chat[/public]` | multipart `audio` (WAV) + `session_id` → **MP3 body** + `X-Transcription` + `X-Session-Id`; on 401 retries once as public |

`ApiClient` uses TLS (`WiFiClientSecure`, insecure mode) for `https://` backends and plain TCP for local `http://`; builds an **exact-size** multipart body in PSRAM; long timeouts (12–25 s) absorb STT+chat+TTS round-trips and cloud cold-starts.

### 12.8 Power & resilience
5 V ≥ 2 A with a 470–1000 µF bulk cap across the 5 V rail (absorbs Wi-Fi TX / audio current spikes) + 0.1 µF ceramics per module. Brown-out **detector** disabled in firmware (the cap is the real fix); watchdogs stay enabled; Wi-Fi auto-reconnect; buffers freed per turn; low-heap guard. CPU throttled to 80 MHz during Wi-Fi radio bring-up (display off) to avoid the inrush brown-out, then restored to 240 MHz.

### 12.9 Build (`platformio.ini`)
`espressif32@6.10.0`, Arduino framework, 16 MB QIO flash, octal PSRAM (`qio_opi`), custom `partitions.csv`. Libs: MFRC522, ArduinoJson 7, Adafruit NeoPixel, ESP8266Audio, TFT_eSPI (master).

### 12.10 Delivered kiosk — status & walk-up experience
The kiosk is a **complete, always-on physical product** (no demo/feature-flag modes); `HARDWARE_PRD.md` §12 records the firmware as fully implemented. End-to-end the delivered experience is:

1. **Power on** → PSRAM check, status LED, Wi-Fi brought up first (CPU throttled, display off) to avoid the radio-inrush brown-out, then the TFT lights up and the **animated robot face** begins its idle animation ("Tap card or hold to talk").
2. **Public use** → hold the push-to-talk button, speak; the face shows *listening → thinking → speaking* while the answer is synthesized and played through the speaker.
3. **Personalized use** → tap a university ID card; the kiosk authenticates over RFID, **greets the student by name**, and unlocks personal answers (GPA, schedule, eligibility, …) for the session.
4. **Safety/clean-up** → re-tap to log out; the session auto-expires (5 min inactivity / 15 min hard lifetime); watchdog + Wi-Fi auto-reconnect keep it running unattended.

This subsystem is the project's human–machine-interaction contribution and the live-demo centerpiece (the RFID "tap → greeted by name" moment). It reuses the *same* backend and the *same* HCF pipeline as the web client — voice is just another door into the same brain.

---

## 13. External services & integrations (consolidated)

| Service | Used for | Where |
|---|---|---|
| **OpenAI Chat** (`gpt-4o-mini`) | agent reasoning, tool-calling, summarization, eval judge | `agent_service`, `role_agent_service`, `conversation_service`, `eval` |
| **OpenAI Embeddings** (`text-embedding-3-small`, 1536-d) | RAG retrieval + router centroids | `rag_service`, `hcf_router` |
| **OpenAI Whisper** (`whisper-1`) | speech-to-text | `voice_service` |
| **OpenAI TTS** (`tts-1`, `alloy`) | text-to-speech (MP3) | `voice_service` |
| **Azure AI Document Intelligence** (`prebuilt-layout`) | PDF → text+tables for admin RAG ingestion (pypdf fallback) | `routers/rag.py` |
| **PostgreSQL + pgvector** | structured data + vector store | everywhere |
| **Redis** | embedding cache, rate limiting | `core/redis`, `core/rate_limit` |
| **OULAD dataset** (public) | offline at-risk model training | `ml/oulad_pipeline.py` |

---

## 14. Datasets & seed data

- **Structured seed:** realistic mock data (currently **5 students, 56 courses, 26 enrollments, 8 professors, 1 dean**, plus departments/degree plans/schedules/exams/financials). Seeded via `app.seed.seed_main` (+ helper scripts for offerings, prerequisites, department `about`).
- **RAG corpus:** **40 hand-authored markdown docs** across 6 categories — curriculum (9), policies (8), services (7), staff (7), institutional (5), registration (4) — in `app/seed/rag_docs/`. Ingested via `python -m app.seed.seed_rag` (→ **60 embedding rows**). Some staff docs are role-scoped to demonstrate the firewall.
- **Skill artifact:** `seed/generated/course_skills.json` (LLM-tagged, committed).
- **OULAD:** raw CSVs in `backend/data/oulad/`; trained artifact in `app/ml/artifacts/oulad_at_risk.joblib`.

---

## 15. Evaluation (Enhancement #10) — `backend/eval/`

Offline harness (`python -m eval.run_all`) producing `eval/results/EVALUATION_RESULTS.md` + **11 figures** + raw JSON. Three pillars:

| Pillar | Method | Headline result |
|---|---|---|
| **HCF vs Plain RAG** | 31-question set across the intent taxonomy; both systems answer; impartial LLM judge scores accuracy/hallucination/relevance vs an **authoritative ground truth** (live DB data for personal/planning, verbatim policy docs for policy) | **89.7 % vs 46.5 %** overall accuracy; on the 17 personalized questions RAG cannot reach: **85 % vs 3 %**; policy parity 96 % vs 99 % |
| **Layer-3 router** | held-out labeled queries (distinct from prototypes) | accuracy **82.6 %**, macro-F1 **0.835**, confusion matrix |
| **Competency / OULAD** | stratified holdout + on-campus sanity | ROC-AUC **0.912**, F1 **0.836**; at-risk probability anti-correlates with GPA |
| **Permission Firewall** | deterministic red-team battery | **0 % unauthorized** (18/18 attacks blocked, legit actions allowed) |

The evaluation also **found and fixed two real Layer-3 routing bugs**: "add/drop period" misrouting to the write-action intent, and policy questions stranded in intents lacking retrieval — both corrected (lexical disambiguation + retrieval fallback), lifting HCF accuracy from 0.836 to 0.897.

---

## 16. Testing & quality

- **Backend:** `pytest` (`tests/test_auth.py`; `tests/test_conversation_latency.py` — hermetic in-memory SQLite latency benchmark proving compaction keeps prompt size flat); standalone scripts `scripts/redteam_firewall.py`, `scripts/test_competency.py`, `scripts/smoke_test.py`.
- **Frontend:** Vitest + Testing Library (`stores/__tests__`, `lib/__tests__`).
- **Evaluation suite** doubles as a regression harness for the AI behavior.

---

## 17. Proposal → implementation: additions, refinements, and stale statements

**Important framing for the report.** The `Proposal.txt` (19 Jan 2026) is the *starting* scope. A large part of what exists today was **added deliberately during implementation** (driven by `MASTER_ENHANCEMENT_PLAN.md`), not because the proposal was wrong. So the gaps below fall into three distinct buckets — only the third is "the document is outdated/incorrect." Treat the first bucket as **contributions to highlight**, not as corrections.

### 17.A — Intentional additions made after the proposal (planned evolution — these are the project's strengths)
These were **not** in the proposal and were introduced during implementation:
- **HCF (Hybrid Context Fusion)** — the whole 3-layer architecture and the explicit Layer-3 intent/role router. The proposal described plain RAG only.
- **Student Competency Model** — skill fingerprint, recommendation engine, and the OULAD-trained at-risk predictor (real ML). Not in the proposal.
- **Permission Firewall** — enforcement-outside-the-LLM, scope binders, content guard, CVTS trust scoring. Not in the proposal.
- **Curriculum Knowledge Graph** — the prerequisite DAG and its algorithms (critical path, bottlenecks, min-semester scheduling).
- **Five-role multi-stakeholder portals** — the proposal defined **two** roles (Student, Admin); implementation added **professor, department_head, dean**, multi-role users, and in-portal role switching, each with its own dashboard and role-scoped agent.
- **Context-aware conversation with compaction** — rolling summarization + tool-result persistence.
- **System Evaluation harness** (`eval/`) — HCF-vs-RAG, router, OULAD, and firewall red-team experiments.
- **Azure AI Document Intelligence** for PDF-layout ingestion (admin RAG upload), with a pypdf fallback.
- **SSE streaming chat** and **streaming sentence-chunked voice** on the web client.

> In the report, present bucket 17.A as the gap between the proposed plan and the delivered system — i.e. the engineering and research contributions that go beyond the original brief.

### 17.B — Refinements / parameter choices settled during implementation (neither error nor headline)
- **RAG parameters:** proposal suggested 500–800-token chunks; implementation settled on **chunk 512 / overlap 50 / top-k 2 / min-score 0.2**, with title-prefixed chunks and CVTS trust filtering.
- **Embedding model:** fixed to **`text-embedding-3-small`** (1536-d).
- **Voice models:** **Whisper `whisper-1`** (STT) and **OpenAI `tts-1`/`alloy`** (TTS).

### 17.C — Genuinely stale or incorrect statements in the older documents (code wins)
Only these are cases where a document asserts something the code contradicts:
1. **Hardware pinout.** `pinout.txt`/`component*.txt` place RFID on GPIO 35–37, which the N16R8's octal PSRAM consumes — it could never work. **`src/config.h` is authoritative** (RFID on 10–14). The hardware PRD already reconciles to `config.h`.
2. **Conversation storage shape.** The proposal's `Conversation_Logs` describes one JSONB blob of messages; the code stores **one row per turn** in `conversation_logs` with tool-call/tool-result/summary columns.
3. **Microphone.** Proposal says "USB microphone *or* I2S"; the build uses the **INMP441 I2S MEMS** mic exclusively.
4. **Frontend TTS comment.** `use-tts.ts` mentions "Google Cloud voices when configured" — the backend TTS is **OpenAI `tts-1` only**; that comment is aspirational, not implemented.
5. **In-chat document Q&A.** Implied by the proposal; **descoped**. Only **admin** ingestion of PDFs into the shared corpus exists (the chat does not answer against a user-uploaded file).

---

## 18. Contribution → implementation map

| Contribution | Type | Primary code |
|---|---|---|
| **HCF (Hybrid Context Fusion)** | architecture (headline) | `hcf_router.py`, `agent_service.py`, `function_executor.py`, `rag_service.py` |
| **Student Competency Model** | ML (wow) | `competency_service.py`, `competency_predictor.py`, `skill_taxonomy.py`, `ml/oulad_pipeline.py` |
| **Permission Firewall** | security | `permission_firewall.py`, `content_guard.py`, `rag_service._rag_visibility_filter` |
| **Curriculum Knowledge Graph** | foundation | `curriculum_graph_service.py` |
| **Course Recommendation Engine** | supporting | `curriculum_graph_service.get_course_recommendations` |
| **Role-Aware Multi-Stakeholder** | supporting | `dependencies.py`, `role_agent_service.py`, per-role routers |
| **Context-Aware Conversation** | supporting | `conversation_service.py` |
| **Multi-Modal (text + voice)** | supporting | `voice_service.py`, `routers/voice.py`, `lib/use-tts.ts` |
| **Physical Robotic Interface** | supporting/demo | `hardware/` firmware |
| **System Evaluation** | process/research | `eval/` |

---

## 19. Running the full system

### 19.1 Prerequisites
PostgreSQL (with the `vector` extension), Redis, Python 3.11 venv, Node 18+, an `OPENAI_API_KEY` in `backend/.env`. (Azure DI keys optional — only for PDF ingestion.)

### 19.2 Backend (FastAPI)
```bash
cd backend
source venv/Scripts/activate           # Windows Git Bash; or venv\Scripts\activate on cmd/PowerShell
pip install -r requirements.txt
alembic upgrade head                    # create/upgrade schema
python -m app.seed.seed_main            # seed structured data
python -m app.seed.seed_rag             # ingest the 40-doc RAG corpus (needs OpenAI key)
python -m app.seed.seed_skills          # (optional) regenerate course→skill artifact
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
#   API:    http://localhost:8000
#   Swagger http://localhost:8000/docs
```

### 19.3 Frontend (React)
```bash
cd frontend
npm install
# optional: echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev          # http://localhost:5173  (a CORS-allowed origin)
# production: npm run build && npm run preview
```

### 19.4 Machine learning & evaluation
```bash
cd backend
python -m app.ml.train_oulad     # (re)train the at-risk model from data/oulad/*.csv
python -m eval.run_all           # full evaluation → eval/results/EVALUATION_RESULTS.md
python -m eval.run_all --quick   # fast smoke (smaller HCF subset)
python -m scripts.redteam_firewall   # firewall red-team only
```

### 19.5 Hardware (ESP32-S3, PlatformIO)
Edit `hardware/src/config.h`: set `WIFI_SSID` / `WIFI_PASSWORD` (2.4 GHz) and `BACKEND_URL` to your PC's LAN IP (`ipconfig`), e.g. `http://192.168.1.X:8000`. The backend must run with `--host 0.0.0.0` so the kiosk can reach it.
```bash
cd hardware
pio run                          # build
pio run --target upload          # flash
pio device monitor --baud 115200 # serial monitor (watch the RMS audio self-test)
```

---

## 20. Repository layout

```
smart-university-assistant/            # main repo (git)
├── backend/
│   ├── app/  (config, main, database, dependencies, core/, models/, schemas/,
│   │          routers/, services/, seed/, ml/)
│   ├── eval/        # evaluation harness (#10) + results/
│   ├── tests/       # pytest (auth, conversation latency)
│   ├── scripts/     # redteam, competency smoke, seeding helpers
│   ├── alembic/     # migrations
│   └── data/oulad/  # OULAD CSVs (ML training input)
├── frontend/        # React 19 SPA (src/: api, lib, stores, hooks, pages, components, routes.config)
└── MASTER_ENHANCEMENT_PLAN.md, PROJECT_TECHNICAL_REFERENCE.md (this file)

smart-university-files/                # supporting material
├── hardware/        # ESP32-S3 firmware (PlatformIO): src/, HARDWARE_PRD.md, platformio.ini
├── files/           # proposal, plans, API docs, component lists, run.txt (mostly OUTDATED — see §17)
└── frontend_backup/ # superseded early frontend (ignore)
```

---

## Appendix A — Diagrams

> All diagrams are **Mermaid** (render natively on GitHub, VS Code with a Mermaid extension, Obsidian, and mermaid.live). For the report, paste into mermaid.live and export SVG/PNG. They are drawn from the actual schema (foreign keys in `app/models/`) and the verified firmware↔backend flow.

### A.1 Entity–Relationship diagram (data model)

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "1:1 profile"
    USERS ||--o| FACULTY_MEMBERS : "1:1 profile"
    USERS ||--o{ CONVERSATION_LOGS : "owns"
    USERS ||--o{ ANNOUNCEMENTS : "created_by"

    FACULTY_MEMBERS ||--o| PROFESSORS : "1:1"
    FACULTY_MEMBERS ||--o| DEPARTMENT_HEADS : "1:1"
    FACULTY_MEMBERS ||--o| DEANS : "1:1"

    FACULTIES ||--o{ DEPARTMENTS : "has"
    FACULTIES ||--o{ DEANS : "led by"
    FACULTIES ||--o{ ANNOUNCEMENTS : "scoped to"
    FACULTIES ||--o{ RAG_EMBEDDINGS : "scoped to"

    DEPARTMENTS ||--o| DEPARTMENT_HEADS : "head_of_department_id"
    DEPARTMENT_HEADS }o--|| DEPARTMENTS : "heads (department_id)"
    DEPARTMENTS ||--o{ COURSES : "offers"
    DEPARTMENTS ||--o{ DEGREE_PLANS : "defines"
    DEPARTMENTS ||--o{ PROFESSORS : "staffs"
    DEPARTMENTS ||--o{ STUDENTS : "enrolls"
    DEPARTMENTS ||--o{ TUITION_FEES : "priced by"
    DEPARTMENTS ||--o{ ANNOUNCEMENTS : "scoped to"
    DEPARTMENTS ||--o{ RAG_EMBEDDINGS : "scoped to"

    DEGREE_PLANS ||--o{ DEGREE_PLAN_COURSES : "contains"
    DEGREE_PLANS ||--o{ STUDENTS : "followed by"
    COURSES ||--o{ DEGREE_PLAN_COURSES : "listed in"

    PROFESSORS ||--o{ COURSES : "instructs (instructor_id)"
    COURSES ||--o{ PREREQUISITES : "requires (course_id)"
    COURSES ||--o{ PREREQUISITES : "is prereq for (prerequisite_course_id)"

    STUDENTS ||--o{ STUDENT_ENROLLMENTS : "enrolls"
    COURSES ||--o{ STUDENT_ENROLLMENTS : "taken as"
    STUDENTS ||--o{ FINANCIAL_RECORDS : "billed"

    COURSES ||--o{ EXAMS : "scheduled"
    COURSES ||--o{ SCHEDULES : "timetabled"
    COURSES ||--o{ ANNOUNCEMENTS : "about"

    USERS {
        int id PK
        string email UK
        string hashed_password
        bool is_admin
        string rfid_tag UK
        bool is_active
    }
    STUDENTS {
        int id PK
        int user_id FK "UK → users"
        int department_id FK "→ departments"
        int degree_plan_id FK "→ degree_plans"
    }
    FACULTY_MEMBERS {
        int id PK
        int user_id FK "UK → users"
    }
    PROFESSORS {
        int id PK
        int faculty_member_id FK "UK"
        int department_id FK
    }
    DEPARTMENT_HEADS {
        int id PK
        int faculty_member_id FK "UK"
        int department_id FK
    }
    DEANS {
        int id PK
        int faculty_member_id FK "UK"
        int faculty_id FK
    }
    COURSES {
        int id PK
        string code UK
        string name
        int credits
        int department_id FK
        int instructor_id FK "→ professors (nullable)"
    }
    PREREQUISITES {
        int course_id FK
        int prerequisite_course_id FK
    }
    DEGREE_PLAN_COURSES {
        int degree_plan_id FK
        int course_id FK
        bool is_elective
    }
    STUDENT_ENROLLMENTS {
        int id PK
        int student_id FK
        int course_id FK
        string semester
        string grade
        string status
    }
    CONVERSATION_LOGS {
        int id PK
        int user_id FK
        string session_id
        string role "user|assistant|tool|summary"
        text content
        text tool_calls "JSON (nullable)"
        string tool_call_id
        string name
        int summary_watermark_id
    }
    RAG_EMBEDDINGS {
        int id PK
        text content
        vector embedding "1536-d"
        string source_document
        int chunk_index
        jsonb metadata_
        array target_roles "userrole[]"
        int faculty_id FK
        int department_id FK
        int target_year
    }
```

### A.2 Voice-kiosk round trip (sequence)

```mermaid
sequenceDiagram
    actor Student
    participant K as ESP32-S3 Kiosk
    participant API as FastAPI Backend
    participant AI as HCF Agent
    participant FW as Permission Firewall
    participant OAI as OpenAI

    Note over Student,K: (Optional) RFID authentication
    Student->>K: Tap university ID card
    K->>K: RC522 reads UID (debounced)
    K->>API: POST /api/auth/rfid {rfid_tag}
    API->>API: authenticate_rfid → issue JWT (15 min, is_rfid)
    API-->>K: 200 {access_token, role}
    K->>API: GET /api/students/me/profile (Bearer)
    API-->>K: {first_name, last_name}
    K-->>Student: Robot face = happy, "Hi, <name>!"

    Note over Student,K: Voice query
    Student->>K: Hold PTT and speak
    K->>K: INMP441 → I2S0 → 16-bit PCM in PSRAM (DC-blocked)
    Student->>K: Release PTT (or 7 s max)
    K->>K: Prepend 44-byte WAV header
    K->>API: POST /api/voice/chat (multipart WAV + session_id, Bearer)
    API->>OAI: Whisper STT (WAV → text)
    OAI-->>API: transcription
    API->>AI: chat_service.chat(text, user, session)
    AI->>AI: L3 router → intent + tool subset + scope
    AI->>OAI: chat completion (with routed tools)
    OAI-->>AI: tool call(s)
    AI->>FW: enforce(role, tool, args)
    FW-->>AI: allowed (scope-bound) or DENIED
    AI->>AI: execute tool → live DB data (L2)
    AI->>OAI: chat completion (tool results)
    OAI-->>AI: final answer
    AI-->>API: response text (+ session_id)
    API->>OAI: TTS (text → MP3)
    OAI-->>API: MP3 bytes
    API-->>K: 200 audio/mpeg + X-Transcription + X-Session-Id
    K->>K: ESP8266Audio decodes MP3 → I2S1 → MAX98357A
    K-->>Student: Speak answer (face = speaking)
    Note over K,API: On HTTP 401 (token expired) → clear auth, retry once on /api/voice/chat/public
```

### A.3 Kiosk hardware block diagram

```mermaid
flowchart LR
    RFID["RC522 RFID<br/>(SPI bus A: 10-14)"] -->|UID| SM
    MIC["INMP441 Mic<br/>(I2S0: 8/15/18)"] -->|PCM| SM
    PTT["PTT Button<br/>(GPIO42)"] -->|press| SM
    subgraph ESP["ESP32-S3-DevKitC-1 N16R8 (16MB flash / 8MB PSRAM)"]
        SM["App State Machine<br/>main.cpp"]
    end
    SM -->|"I2S1: 21/47/48"| AMP["MAX98357A<br/>DAC + 3W amp"]
    AMP --> SPK["8Ω 5W Speaker"]
    SM -->|"SPI bus B: 4/5/6/7/9"| TFT["ILI9488 480x320<br/>+ Robot Face"]
    SM -->|"1-wire: GPIO41"| LED["WS2812 LED"]
    SM <-->|"Wi-Fi / HTTP(S)"| BE["FastAPI Backend"]
```

### A.4 Kiosk state machine

```mermaid
stateDiagram-v2
    [*] --> IDLE_UNAUTH
    IDLE_UNAUTH --> AUTH_PENDING: RFID tap
    AUTH_PENDING --> IDLE_AUTH: auth ok (greet by name)
    AUTH_PENDING --> ERROR: auth fail
    IDLE_AUTH --> IDLE_UNAUTH: re-tap logout / timeout
    IDLE_UNAUTH --> RECORDING: hold PTT
    IDLE_AUTH --> RECORDING: hold PTT
    RECORDING --> SENDING: release / 7s max
    RECORDING --> IDLE_UNAUTH: too short (< MIN_RECORD_BYTES)
    SENDING --> PLAYING: 200 + MP3
    SENDING --> ERROR: request failed
    PLAYING --> IDLE_UNAUTH: done (public)
    PLAYING --> IDLE_AUTH: done (authenticated)
    ERROR --> IDLE_UNAUTH: 3s timeout
```

---

*Generated from a direct reading of the implemented code (backend, frontend, firmware) and the supporting files, on 2026-06-16. Where code and documents disagreed, the code was taken as authoritative (§17).*
