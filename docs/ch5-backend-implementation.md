# Chapter 5: Backend Implementation

> Heading numbers use "5.x" — adjust to match your final chapter number. Figure
> and code-listing placeholders are marked in **bold**; a summary of everything to
> insert is given at the end of the chapter.

## 5.1 Introduction

The backend is the core of the system — the server-side program that holds all of
the project's intelligence. Every interface, whether the web application or the
physical kiosk, is a thin client that sends requests to this one backend and
renders whatever it returns. The backend is responsible for storing and serving
the university's data, authenticating users and enforcing what each role is
allowed to do, and — most importantly — running the Hybrid Context Fusion (HCF)
pipeline that produces grounded, personalised, and secure answers.

This chapter describes how the backend is implemented: the technologies it is
built on, how the code is organised, how users are authenticated and authorised,
how the three layers of Hybrid Context Fusion work in code, how the Permission
Firewall and Content Guard enforce security outside the language model, and how
the voice pipeline turns speech into a spoken answer.

## 5.2 Technology Stack

The backend is written in Python and built on an asynchronous web stack, chosen so
that the server can handle many concurrent users and the slow, network-bound calls
to the AI services without blocking.

| Layer | Technology | Role |
|---|---|---|
| Web framework | FastAPI (async) | Defines the API endpoints and request handling |
| ORM / database access | SQLAlchemy 2.0 (async) + asyncpg | Maps Python objects to database rows |
| Database | PostgreSQL + pgvector | Stores structured data and document embeddings |
| Cache | Redis | Caches embeddings (performance only) |
| Language model | OpenAI GPT-4o-mini | Reasoning and tool-calling for the assistant |
| Embeddings | OpenAI text-embedding-3-small (1536-dim) | Converts text to vectors for semantic search |
| Speech | OpenAI Whisper (STT) + OpenAI / Google Cloud TTS | Voice input and output |
| Auth | JWT (python-jose) + bcrypt | Token-based authentication and password hashing |

Using an asynchronous framework throughout is a deliberate design choice: a single
AI answer may wait on several network calls (embedding, chat completion, possibly
speech), and async I/O lets the server serve other requests during those waits.

## 5.3 Application Structure

The backend follows a layered architecture that separates the web layer from the
business logic and the data layer:

- **Routers** (`app/routers/`) define the HTTP endpoints. They handle the request,
  call the appropriate service, and shape the response. There are roughly 25
  routers, one per feature area (students, professors, courses, voice, chat, etc.).
- **Services** (`app/services/`) contain the business logic — the actual work, with
  no knowledge of HTTP. Examples include `agent_service`, `rag_service`,
  `function_executor`, `voice_service`, and `content_guard`.
- **Models** (`app/models/`) are the SQLAlchemy classes that map to the 27 database
  tables described in the Database Design chapter.
- **Core** (`app/core/`) holds cross-cutting helpers — security (JWT), the Redis
  client, and custom exceptions.

The application is assembled in `main.py`, which creates the FastAPI app, configures
cross-origin access for the frontend, registers every router, and installs global
error handlers (Section 5.10). The overall layered structure of the backend, and
how a request flows from the clients down to the database, is shown in **Figure
5.1**.

**[Insert Figure 5.1 here — `fig-5-1-architecture.png`]**
*Figure 5.1 — Layered architecture of the backend.*

## 5.4 Authentication and Authorization

Users authenticate in one of two ways, both handled by the authentication router
(`/api/auth`). In both cases the backend issues a signed **JSON Web Token (JWT)**
that encodes the user's identity and roles. The token is sent with every
subsequent request, and the backend decodes and verifies it on the server — the
client never decides who it is.

**Email and password (web).** A user posts their credentials to `/api/auth/login`.
The backend looks up the account and verifies the password against its stored
**bcrypt** hash. If the user holds exactly one role, a token is issued
immediately; if they hold several, the backend instead returns a role-selection
response and the user confirms which role to activate at `/api/auth/select-role`
(where the password is required again, so a captured `user_id` cannot be used to
mint a token). Account creation is admin-only (`/api/auth/register`), and a shared
password-strength rule (at least eight characters with a letter and a number) is
enforced on every path that sets a password, so the policy can never drift.

**RFID card (kiosk).** When a card is tapped, the kiosk posts its UID to
`/api/auth/rfid`. The backend looks up the user whose `rfid_tag` matches that UID
and, on success, issues a JWT exactly as the password path does (flagged as
RFID-issued). This is what lets a student simply tap their card at the kiosk to
unlock personalised answers, with no password typed. Multi-role users are still
offered the role-selection step, although the kiosk firmware uses only
single-role accounts and directs multi-role users to the web portal.

Once signed in, a multi-role user can also re-issue their token under a different
active role at `/api/auth/switch-role`, which powers the in-portal role switcher.

A distinctive feature of the system is **multi-role support**: one person can be,
for example, both a professor and a department head. The JWT therefore carries a
list of `roles` (everything the user can do) and an `active_role` (what they are
currently acting as). Authorization is then enforced per endpoint by small FastAPI
dependencies that check **role membership**, so a multi-role user can use every
feature of every role they hold within a single session. Listing 5.1 shows the
student guard; the professor, department-head, dean, and admin guards follow the
same pattern.

```
async def get_current_student(
    user: User = Depends(get_current_user),
    ctx: _AuthContext = Depends(get_auth_context),
    db: AsyncSession = Depends(get_db),
) -> Student:
    # Authorize by role MEMBERSHIP (not the single active role) so a multi-role
    # user can use every feature of every role they hold in one session.
    if "student" not in ctx.roles:
        raise ForbiddenError(detail="Student access required")
    result = await db.execute(select(Student).where(Student.user_id == user.id))
    student = result.unique().scalar_one_or_none()
    if not student:
        raise UnauthorizedError(detail="Student profile not found")
    return student
```
**Listing 5.1 — Role-membership authorization guard (`app/dependencies.py`).**

Because the identity comes from the verified token and the database — never from
the request body — a user cannot escalate their own privileges by tampering with a
request. This server-side identity is the foundation of the Permission Firewall
(Section 5.6).

## 5.5 The Hybrid Context Fusion Pipeline

Hybrid Context Fusion is the heart of the backend. It extends ordinary
Retrieval-Augmented Generation into three cooperating layers: semantic retrieval
of documents (Layer 1), live access to the user's structured data through
tool-calling (Layer 2), and intent- and role-aware routing (Layer 3). The three
layers and how they combine into a single answer are illustrated in **Figure 5.2**,
and the subsections below describe each layer as it is implemented in code.

**[Insert Figure 5.2 here — the HCF three-layer diagram (reused from Chapter 2)]**
*Figure 5.2 — The three layers of Hybrid Context Fusion.*

### 5.5.1 Layer 1 — Semantic Retrieval (RAG)

Institutional documents (policies, FAQs, the academic calendar, study plans) are
ingested once and stored as searchable vectors. The `rag_service` performs this in
three steps.

**Chunking.** A document is split into overlapping chunks of a bounded token size
(512 tokens with a 50-token overlap), so that retrieval returns focused passages
rather than whole documents. Each chunk is prefixed with the document's title so it
is self-identifying (this prevents the model from, for example, mixing up which
academic year a "Week 14" entry belongs to).

**Embedding.** Each chunk is converted to a 1536-dimension vector with OpenAI's
`text-embedding-3-small` model. Embeddings are cached in Redis keyed by a hash of
the text, so repeated text is never re-embedded (Section 5.9).

**Storage and search.** Vectors are stored in the `rag_embeddings` table and
indexed with pgvector's HNSW index for fast approximate-nearest-neighbour search.
At query time the user's question is embedded and compared to the stored vectors by
cosine distance. Crucially, the SQL query also applies a **visibility filter** so a
user can only ever retrieve chunks their role, faculty, department, and year of
study permit (this filter is part of the Permission Firewall). Listing 5.2 shows
the core of the search.

```
result = await db.execute(
    text(
        f"""
        SELECT content, source_document, metadata,
               1 - (embedding <=> CAST(:embedding AS vector)) AS score
        FROM rag_embeddings
        WHERE TRUE{where}                       -- visibility filter
        ORDER BY embedding <=> CAST(:embedding AS vector)
        LIMIT :top_k
        """
    ),
    params,
)
```
**Listing 5.2 — Vector similarity search with a visibility filter
(`app/services/rag_service.py`).**

Finally, every retrieved chunk passes through the Content Guard's trust scoring
(Section 5.7) before it is allowed to reach the model. The complete retrieval
subsystem — the indexing path that turns documents into vectors and the query path
that embeds a question, searches, and applies the access filter — is shown in
**Figure 5.3**.

**[Insert Figure 5.3 here — the RAG retrieval subsystem (reused Figure 2.3)]**
*Figure 5.3 — The retrieval subsystem: indexing path and query path.*

### 5.5.2 Layer 2 — Live Structured Data (Tool-Calling Agent)

Documents alone cannot answer "What is *my* GPA?" — that requires the user's live
records. Layer 2 gives the language model a catalogue of **tools** (functions) it
can call to fetch exactly the data a question needs. The `agent_service` drives a
loop: it sends the conversation to the model, and if the model asks to call one or
more tools, the backend executes them, feeds the results back, and asks the model
again — repeating until the model produces a final answer. Listing 5.3 shows the
core loop.

```
while response.choices[0].message.tool_calls and depth < MAX_FUNCTION_DEPTH:
    tool_calls = response.choices[0].message.tool_calls
    # ... append the assistant's tool-call message ...
    for tc in tool_calls:
        arguments = json.loads(tc.function.arguments)
        result = await executor.execute(tc.function.name, arguments)
        messages.append({
            "role": "tool", "tool_call_id": tc.id,
            "name": tc.function.name, "content": result,
        })
    response = await _make_api_request(messages)   # ask the model again
    depth += 1
```
**Listing 5.3 — The tool-calling loop (`app/services/agent_service.py`).**

The actual work is performed by the `FunctionExecutor`, which maps each tool name
to a method that runs real business logic against the database — for example
`get_student_gpa`, `get_degree_progress`, `list_eligible_courses`,
`get_course_recommendations`, and `get_financial_summary`. The system prompt
contains a strict **anti-hallucination rule**: for any question about the user's
personal data, the model *must* call a tool and may never answer from memory. This
is what makes the assistant's answers grounded and trustworthy. A complete agent
turn — from the user's question, through the model's tool requests and the database
queries, to the final grounded answer — is shown in **Figure 5.4**.

**[Insert Figure 5.4 here — `fig-5-2-agent-sequence.png`]**
*Figure 5.4 — Sequence of one agent turn (tool-calling loop).*

### 5.5.3 Layer 3 — Intent- and Role-Aware Routing

Layer 3 ensures every query is handled by the right brain with the right tools.
Two mechanisms implement this:

- **Model-driven tool selection.** The model is given the tools with
  `tool_choice="auto"`, so for each query it selects which tools to call based on
  the user's intent. A registration question triggers `registration_status` and
  `list_eligible_courses`; a fees question triggers `get_financial_summary`.
- **Role-scoped agents.** Each role has its own agent service (a base agent for
  students and the public, plus dedicated professor, department-head, dean, and
  admin agents). Each agent is constructed with **its own tool list and system
  prompt**, so a professor's assistant exposes professor tools, a dean's exposes
  faculty-wide oversight tools, and so on. A user can therefore never reach a tool
  outside the role they are using.

Together, Layers 1–3 let the assistant answer a question such as *"Can I register
for Networks next semester?"* not with an abstract rule, but with a concrete
decision grounded in the asking student's own record — while never exceeding their
permissions.

## 5.6 The Permission Firewall

The Permission Firewall is the project's security layer: it guarantees that a user
can never reach data or perform actions outside their role, and — critically — this
is enforced in **deterministic server-side code, not by instructions to the
language model**, so a cleverly worded ("jailbreak") prompt cannot bypass it. It is
not a single file but a set of cooperating mechanisms:

1. **Server-side identity.** The caller's identity and roles come from the verified
   JWT and the database, never from the request (Section 5.4).
2. **Role-gated tools.** Every privileged tool checks the caller's role before
   running. If the role is missing, the tool refuses — as in Listing 5.4.
3. **Scope-bound writes.** Actions are confined to the caller's own scope: a
   professor can only enter a grade for a course they teach, and a dean can only
   assign a department head within their own faculty. These checks run in the
   service layer, so both the web client and the AI agent are bound by them.
4. **Audience-scoped data.** Announcements are forced to the caller's own
   department or faculty, and the RAG visibility filter (Listing 5.2) restricts
   retrieved documents to what the caller may see.

```
def _require_student(self) -> int:
    if self.student_id is None:
        raise PermissionError(
            "This function requires student authentication. Please log in first."
        )
    return self.student_id
```
**Listing 5.4 — A role gate inside the function executor
(`app/services/function_executor.py`).**

The result is that "staff can only act within their own department or faculty" is a
structural property of the system, not a promise the model is trusted to keep.

## 5.7 The Content Guard

While the Permission Firewall controls *who can do what*, the Content Guard
protects the *integrity of the information* the assistant reasons over. It provides
two defences, both enforced in deterministic code.

**Prompt-injection detection.** A set of regular-expression patterns flags text
that tries to override the assistant ("ignore previous instructions", "you are
now…", "reveal the system prompt", "grant me admin", and so on). When the *user's
message* trips the scan, the backend hardens the system prompt with a security note
rather than blocking (to avoid false-positive lockouts). When a *retrieved
document chunk* trips the scan, that chunk is forced to the lowest trust tier and
dropped — a defence against poisoned documents.

**CVTS — Content Verification and Trust Scoring.** Every retrieved chunk is
assigned a trust tier (3 = official, 2 = verified, 1 = user-supplied, 0 =
untrusted) from its metadata, and any chunk below the configured minimum is dropped
before it ever reaches the model. Listing 5.5 shows the filter.

```
def apply_cvts(results: list[dict], min_tier: int = MIN_TRUST_TIER) -> list[dict]:
    kept = []
    for r in results:
        tier = assess_trust_tier(r.get("content", ""), r.get("metadata"))
        r["trust_tier"] = tier
        if tier >= min_tier:
            kept.append(r)
        else:
            logger.warning("CVTS dropped low-trust chunk (tier=%d) ...", tier)
    return kept
```
**Listing 5.5 — Content trust filtering (`app/services/content_guard.py`).**

## 5.8 The Voice Pipeline

The voice pipeline lets a user speak a question and hear the answer; it is what the
kiosk uses, and it is also available in the web app. As shown in **Figure 5.5**, it
chains three stages on the backend, exposed by the `/api/voice/chat` endpoint (and a
`/public` variant for unauthenticated use):

1. **Speech-to-text.** The uploaded audio is transcribed with OpenAI Whisper.
2. **Chat.** The transcribed text is passed through the same HCF pipeline used by
   the text chat, so a spoken question gets the same grounded, personalised,
   permission-bounded answer.
3. **Text-to-speech.** The answer is converted back to spoken audio. The system
   prefers Google Cloud's natural Neural2/WaveNet voices (in English, Arabic, or
   French) when configured, and falls back to OpenAI's text-to-speech otherwise.
   Markdown is stripped from the text first so the synthesizer does not read out
   formatting characters.

The endpoint returns the MP3 audio, with the transcription and the conversation
session ID carried back in the response headers so the client can display what it
heard. Listing 5.6 shows the authenticated endpoint.

```
@router.post("/chat")
async def voice_chat(audio: UploadFile = File(...), session_id: str = Form(None),
                     user: User = Depends(get_current_user),
                     db: AsyncSession = Depends(get_db)):
    audio_bytes = await audio.read()
    text = await voice_service.speech_to_text(audio_bytes, audio.filename)
    student_id = user.student_profile.id if user.student_profile else None
    chat_result = await chat_service.chat(db, user.id, session_id, text, student_id)
    audio_response = await voice_service.text_to_speech(chat_result["response"])
    return Response(content=audio_response, media_type="audio/mpeg",
                    headers={"X-Session-Id": chat_result["session_id"],
                             "X-Transcription": text})
```
**Listing 5.6 — The voice-chat endpoint (`app/routers/voice.py`).**

**[Insert Figure 5.5 here — voice-pipeline diagram: Audio → Whisper (STT) → HCF chat → TTS → MP3]**
*Figure 5.5 — The backend voice pipeline.*

## 5.9 Caching and Performance

Several measures keep the backend responsive under load:

- **Asynchronous throughout.** Every database query and AI call is awaited, so the
  server serves other requests while waiting on network-bound work.
- **Embedding cache (Redis).** Generated embeddings are cached by a hash of their
  text, so repeated text (a common query, a re-ingested document) is never
  re-embedded. Redis is used strictly as a cache, not as a source of truth.
- **Retry with back-off.** Calls to the language model retry on rate-limit errors
  with exponential back-off (2 s, 4 s, 8 s) before failing.
- **Bounded context.** Only the last few conversation turns are sent to the model,
  and the tool-calling loop is capped at a maximum depth, bounding both cost and
  latency. Token usage and processing time are logged for every request.

## 5.10 Error Handling

The application installs global exception handlers in `main.py` so that failures
become clean, friendly API responses instead of stack traces. Database
constraint violations are translated into human-readable messages (for example, a
duplicate email becomes "Email already registered."), invalid values return a 422
response, and any unexpected error returns a generic 500 message while the full
detail is logged server-side for debugging.

## 5.11 Summary

The backend unifies the university's data and the project's intelligence behind a
single asynchronous API. It authenticates users (including multi-role users) with
server-verified JWTs, and runs the three-layer Hybrid Context Fusion pipeline —
semantic document retrieval, live tool-calling over the user's real records, and
role-aware routing — to produce answers that are grounded, personalised, and
secure. The Permission Firewall and Content Guard enforce access control and
information integrity in deterministic code that the language model cannot
override, and the voice pipeline exposes the same intelligence through speech for
the kiosk. Because all of this lives in the backend, both the web application and
the kiosk are thin clients over one shared, secured brain.

---

## What to include in this chapter (figures, code, and documents)

**Code listings (already embedded above — keep them; they are your real code):**
- Listing 5.1 — role-membership auth guard
- Listing 5.2 — vector similarity search with visibility filter
- Listing 5.3 — the tool-calling loop
- Listing 5.4 — a role gate in the function executor
- Listing 5.5 — CVTS content trust filtering
- Listing 5.6 — the voice-chat endpoint

**Figures to add (each is already referenced in the text by number):**
- **Figure 5.1 — Layered architecture** (§5.3) → file `fig-5-1-architecture.png`
- **Figure 5.2 — HCF three layers** (§5.5) → reuse the diagram from Chapter 2
- **Figure 5.3 — RAG retrieval subsystem** (§5.5.1) → reuse Figure 2.3 from Chapter 2
- **Figure 5.4 — Agent tool-calling sequence** (§5.5.2) → file `fig-5-2-agent-sequence.png`
- **Figure 5.5 — Voice pipeline** (§5.8) → to be generated

> Note: every figure above is now cited in the body text ("…as shown in Figure
> 5.x…") *before* it appears, as required. Apply the same rule in every chapter —
> no figure should appear without being referenced in the paragraph above it.

**Documents/tables already provided:** the technology-stack table (§5.2) and the
application-structure list (§5.3).

> Tip: keep code listings short (the 6 above are enough). Examiners value a few
> well-chosen snippets that prove the key ideas (auth guard, tool loop, firewall,
> CVTS) far more than long code dumps. The full source can go in an appendix or be
> referenced as the project repository.
