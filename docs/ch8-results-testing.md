# Chapter 8: Results and Testing

> Heading numbers use "8.x" — adjust to your final chapter number. This chapter is
> mostly screenshots and photos: insert your own images where each
> **[Insert Figure 8.x here — …]** marker appears, keep the italic caption below
> each image, and the figure is already referenced in the text above it. Renumber
> the figures sequentially if you add or remove any.

## 8.1 Introduction

The previous chapters described *how* the system is built; this chapter presents the
results — the built system in operation. It shows the web application across all
five roles, the embedded AI assistant answering real questions, and the physical
voice kiosk performing a complete interaction, followed by the testing and
validation carried out to confirm that the system behaves correctly. Together these
results demonstrate that the platform meets its objective: a single, role-aware,
AI-driven system delivered consistently through both a web application and a
physical kiosk.

## 8.2 Web Application Results

This section presents the web application as seen by each type of user. Because all
roles share one role-agnostic interface, each user signs in through the same login
page and is then presented with the pages and tools their role allows.

### 8.2.1 Public Site and Login

A visitor first sees the public home page, shown in **Figure 8.1**, from which they
can browse general information and reach the login page. Signing in is done through
the login page in **Figure 8.2**; a user who holds more than one role is then asked
to choose which role to activate for the session (**Figure 8.3**).

**[Insert Figure 8.1 here — public home page]**
*Figure 8.1 — Public home page of the platform.*

**[Insert Figure 8.2 here — login page]**
*Figure 8.2 — Login page (email and password).*

**[Insert Figure 8.3 here — role selection for a multi-role user]**
*Figure 8.3 — Role selection for a user holding more than one role.*

### 8.2.2 Student Portal

After signing in, a student lands on the AI assistant and can reach all of their
academic pages. The course-registration page (**Figure 8.4**) lets the student
register for eligible courses, with prerequisite, capacity, schedule-conflict, and
financial rules enforced. The course planner (**Figure 8.5**) shows recommended
courses and a multi-semester graduation plan, and the skills page (**Figure 8.6**)
visualises the student's competency profile as a radar chart. The student can also
view their degree progress, transcript, schedule, exams, attendance, and fees
(**Figure 8.7**).

**[Insert Figure 8.4 here — student course registration]**
*Figure 8.4 — Student course-registration page with eligibility checks.*

**[Insert Figure 8.5 here — course planner: recommendations + graduation plan]**
*Figure 8.5 — Course planner: recommended courses and graduation plan.*

**[Insert Figure 8.6 here — skills radar]**
*Figure 8.6 — Student competency profile (skills radar).*

**[Insert Figure 8.7 here — degree progress / transcript / fees]**
*Figure 8.7 — Student degree progress and academic records.*

### 8.2.3 Professor Portal

A professor's portal opens on a dashboard and gives access to the courses they
teach. From a course they can open the student roster, enter grades, record
attendance, schedule exams, and upload course materials, as shown in
**Figure 8.8** and **Figure 8.9**.

**[Insert Figure 8.8 here — professor dashboard / courses]**
*Figure 8.8 — Professor dashboard and the courses they teach.*

**[Insert Figure 8.9 here — student roster / grade entry / attendance]**
*Figure 8.9 — Course roster with grade entry and attendance recording.*

### 8.2.4 Head of Department Portal

The head of department sees a departmental dashboard with analytics and can browse
the department's students, professors, and courses, manage schedules and exams, and
post department announcements, as shown in **Figure 8.10**.

**[Insert Figure 8.10 here — HoD dashboard and department views]**
*Figure 8.10 — Head-of-department dashboard and departmental management.*

### 8.2.5 Dean Portal

The dean's portal presents a faculty-level dashboard and the faculty's departments,
with oversight of schedules and exams, as shown in **Figure 8.11**.

**[Insert Figure 8.11 here — dean dashboard and departments]**
*Figure 8.11 — Dean dashboard and faculty departments.*

### 8.2.6 Administrator Portal

The administrator has the widest scope: a system dashboard plus full management of
users (students, professors, deans), courses, course sections, semesters,
announcements, FAQs, the document knowledge base, and system analytics, as shown in
**Figure 8.12** and **Figure 8.13**.

**[Insert Figure 8.12 here — admin dashboard]**
*Figure 8.12 — Administrator dashboard.*

**[Insert Figure 8.13 here — admin management (users / courses / documents)]**
*Figure 8.13 — Administrator management of users, courses, and the knowledge base.*

### 8.2.7 The AI Assistant in Action

Every role's landing page is the embedded AI assistant. **Figure 8.14** shows a
student asking a personalised question (for example, "What courses can I register
for next semester?") and receiving a grounded answer drawn from their own academic
record — not a generic policy statement. The assistant also accepts voice input and
replies in the language the question was asked (English, Arabic, or French), as
shown in **Figure 8.15**.

**[Insert Figure 8.14 here — assistant answering a personalised question]**
*Figure 8.14 — The AI assistant answering a personalised, data-grounded question.*

**[Insert Figure 8.15 here — assistant voice input / multilingual reply]**
*Figure 8.15 — Voice interaction and multilingual reply in the assistant.*

## 8.3 Hardware (Kiosk) Results

### 8.3.1 The Assembled Device

**Figure 8.16** shows the assembled voice kiosk — the ESP32-S3 with the RFID reader,
microphone, amplifier and speaker, display, and status LED wired together and
powered.

**[Insert Figure 8.16 here — assembled kiosk, powered on]**
*Figure 8.16 — The assembled voice kiosk showing the robot face.*

### 8.3.2 A Full Voice Interaction

**Figure 8.17** shows a complete interaction at the kiosk: a student taps their RFID
card and is greeted by name (the face turns happy and the LED turns green), holds the
button and asks a question (the face shows "listening"), and hears the spoken answer
(the face shows "speaking"). This is the same Hybrid Context Fusion pipeline used by
the web assistant, delivered through the physical device.

**[Insert Figure 8.17 here — kiosk interaction sequence: tap → ask → answer]**
*Figure 8.17 — A full voice interaction at the kiosk (authenticate, ask, hear the answer).*

## 8.4 Testing and Validation

The system was validated functionally — by exercising each feature through its real
interface and confirming the observed behaviour — across the following areas:

- **Per-role functionality.** Each of the five portals was tested to confirm that
  every page loads and every action (registration, grade entry, attendance, exam
  scheduling, user management, etc.) works against live data.
- **The Permission Firewall.** Out-of-scope requests were attempted (for example, a
  student asking the assistant for another student's data, or a professor trying to
  grade a course they do not teach) and confirmed to be refused by the backend,
  demonstrating that access control holds outside the language model.
- **The AI assistant.** The assistant was tested with personalised questions across
  roles, confirming that it calls the correct tools, grounds answers in real records,
  and does not invent data; the content guard was checked against prompt-injection
  attempts.
- **Registration rules.** Eligibility, prerequisite, capacity, schedule-conflict, and
  financial-hold rules were each verified by attempting registrations that should
  succeed and that should be blocked.
- **The voice pipeline.** End-to-end voice was tested on both the web app and the
  kiosk: speech-to-text, the AI answer, and text-to-speech, including the kiosk's
  RFID login and the automatic retry when a token expires.
- **Automated tests.** The backend includes automated unit tests for the
  content-guard, competency, and curriculum-graph logic, and the frontend is
  type-checked with TypeScript; these were run to catch regressions during
  development.

In all cases the system behaved as designed, confirming that the platform delivers
accurate, personalised, and permission-bounded results across both interfaces.

## 8.5 Summary

This chapter presented the system in operation: the web application across all five
roles, the embedded AI assistant answering grounded, personalised questions by text
and by voice, and the physical kiosk performing a full voice interaction. The
testing and validation confirmed that each role's functions work, that the
Permission Firewall reliably refuses out-of-scope requests, that the assistant stays
grounded in real data, and that the voice pipeline works end-to-end on both
interfaces. The results show that the project's objectives have been met in a
working system.

---

## Figures referenced in this chapter (insert your screenshots/photos)

| Figure | Content |
|---|---|
| 8.1 | Public home page |
| 8.2 | Login page |
| 8.3 | Role selection (multi-role) |
| 8.4 | Student course registration |
| 8.5 | Course planner (recommendations + graduation plan) |
| 8.6 | Skills radar |
| 8.7 | Degree progress / transcript / fees |
| 8.8 | Professor dashboard / courses |
| 8.9 | Roster / grade entry / attendance |
| 8.10 | HoD dashboard and department views |
| 8.11 | Dean dashboard and departments |
| 8.12 | Admin dashboard |
| 8.13 | Admin management (users / courses / documents) |
| 8.14 | Assistant — personalised answer |
| 8.15 | Assistant — voice / multilingual |
| 8.16 | Assembled kiosk |
| 8.17 | Full kiosk voice interaction |

> All figures here are **screenshots/photos you provide**. Each already has a caption
> and an in-text reference. Capture the web screenshots from the running app and the
> kiosk photos from your device; insert them via *Insert → Pictures* (don't paste as
> low-res screenshots into a tiny box — insert the image file so it stays sharp).
