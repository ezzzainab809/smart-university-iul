# Chapter 6: Web Application (Frontend) Implementation

> Heading numbers use "6.x" — adjust to match your final chapter number.
> Screenshots of each page belong in the Results chapter; this chapter describes
> how the web application is built. Figure and code placeholders are marked in
> **bold**, and a summary of what to insert is given at the end.

## 6.1 Introduction

The web application is the primary interface of the system — the portal through
which all five stakeholders (students, professors, heads of department, deans, and
administrators) interact with the platform. It is a single-page application that
talks to the backend over HTTP and presents each user with an experience tailored
to their role, including the embedded AI assistant.

This chapter describes how the web application is implemented: the technologies it
is built on, its distinctive role-agnostic routing architecture, how authentication
and the multi-role session are handled on the client, how data is fetched and
cached, the functions available to each role, the embedded AI assistant, and the
user-interface and security measures applied on the client side.

## 6.2 Frontend Technology Stack

The web application is built with modern, widely used web technologies, chosen for
developer productivity, type safety, and a responsive user experience.

| Concern | Technology | Role |
|---|---|---|
| Language | TypeScript | Static typing across the whole app |
| UI library | React 19 | Component-based user interface |
| Build tool | Vite | Fast development server and production bundler |
| Routing | React Router 7 | Client-side navigation |
| Global state | Zustand | Lightweight store (authentication/session) |
| Server state | TanStack React Query | Data fetching, caching, and synchronisation |
| HTTP client | Axios | Calls to the backend API |
| Styling | Tailwind CSS 4 | Utility-first styling |
| UI primitives | Radix UI | Accessible base components (dialogs, menus, tabs) |
| Charts | Recharts | Analytics charts and the skills radar |
| Sanitisation | DOMPurify | Cleans AI-generated HTML before rendering |
| Icons | Lucide | Icon set |
| Theming | next-themes | Light/dark mode |

## 6.3 Application Structure and Role-Agnostic Routing

The most distinctive aspect of the frontend is its **role-agnostic routing**. Most
multi-role applications hard-code a separate URL tree per role (`/admin/...`,
`/student/...`, and so on). This application instead uses a **single, shared set of
URLs** — `/courses`, `/schedule`, `/assistant`, etc. — and decides *which component
to render* based on the roles the logged-in user holds. The whole route table lives
in one file, `routes.config.ts`, which is the single source of truth.

Each route entry declares its path, the component to render, and the roles
permitted to see it. Because several concepts (the dashboard, courses, the
assistant) render a *different* component per role, the same path can appear several
times — once per role — as shown in Listing 6.1.

```
export const routes: AppRoute[] = [
  // ---- AI Assistant (one component per role) ----
  { path: '/assistant', component: StudentChatPage,     permissions: ['student'] },
  { path: '/assistant', component: ProfessorAssistantPage, permissions: ['professor'] },
  { path: '/assistant', component: HodAssistantPage,    permissions: ['department_head'] },
  { path: '/assistant', component: DeanAssistantPage,   permissions: ['dean'] },
  { path: '/assistant', component: AdminChatPage,       permissions: ['admin'] },
  // ---- Courses (one component per role) ----
  { path: '/courses', component: StudentCoursesPage,    permissions: ['student'] },
  { path: '/courses', component: ProfessorCoursesPage,  permissions: ['professor'] },
  { path: '/courses', component: CoursesAdminPage,      permissions: ['admin'] },
  // … one shared URL, the right page per role …
]
```
**Listing 6.1 — Role-agnostic route entries (`src/routes.config.ts`).**

A helper function, `resolveRoute(path, roles)`, picks the single entry to render for
the current user. When more than one of the user's roles maps the same path to a
different page, a defined role priority decides which one wins. This design has a
powerful consequence: a **multi-role user** (for example, a professor who is also a
head of department) automatically reaches the *union* of everything their roles
allow, in one session, with no duplicated URLs. The navigation sidebar is generated
the same way from a parallel `sidebar.config.ts`, so each user sees exactly the menu
items their roles grant. The structure of this routing is shown in **Figure 6.1**.

**[Insert Figure 6.1 here — role-agnostic routing diagram — `fig-6-1-routing.png`]**
*Figure 6.1 — Role-agnostic routing: one URL resolves to a different page per role.*

Authenticated pages are wrapped in a per-role layout shell (sidebar, header, and the
role switcher), while public pages (the home page, faculty pages, and login) render
outside the portal shell.

## 6.4 Authentication and the Multi-Role Session

Client-side authentication state is held in a small **Zustand** store
(`auth-store.ts`). After login it stores the JWT token, the list of roles the user
holds, and the currently active role, and it derives convenience flags
(`isStudent`, `isAdmin`, …) plus a `hasMultipleRoles` flag that drives the in-header
role switcher. The token and roles are persisted to local storage so a refresh keeps
the user signed in.

Every request to the backend is authenticated automatically by an **Axios
interceptor** that attaches the token, and a response interceptor that logs the user
out and redirects to the login page if the backend ever returns "unauthorized"
(Listing 6.2).

```
client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)
```
**Listing 6.2 — Axios interceptors: attach the token and handle expiry (`src/api/client.ts`).**

For a multi-role user, the header exposes a role switcher that re-issues a token
under a different active role (calling the backend's `switch-role` endpoint), so the
same person can move between, say, their professor and department-head views without
logging out.

## 6.5 Data Layer

Server data is managed with **TanStack React Query**. Each feature area has its own
set of query hooks (for example `use-student-queries`, `use-professor-queries`,
`use-admin-queries`, `use-registration-queries`), which wrap the Axios API modules
(`api/student.ts`, `api/professor.ts`, and so on). React Query handles caching,
background refetching, loading and error states, and cache invalidation after a
mutation — so, for example, registering for a course automatically refreshes the
student's eligible-courses and schedule views. This keeps the UI consistent with the
backend without manual state plumbing.

## 6.6 Per-Role Portals (Functions by Role)

Although all roles share the same shell and URLs, each role's portal exposes a
different set of pages and functions, summarised below.

**Student.** AI assistant, course registration (with eligibility/prerequisite
checks), schedule, degree progress, the course planner (recommendations and
graduation plan), the skills page (competency radar), transcript, exams, attendance,
course materials, fees, and account settings.

**Professor.** AI assistant, dashboard, the courses they teach and each course's
student roster, grade entry, attendance recording, exam scheduling, course-material
upload, a student's academic record, schedule, and account settings.

**Head of Department.** AI assistant, departmental dashboard and analytics, the
department's courses, students, and professors (with detail views), schedules,
exams, department announcements, and account settings.

**Dean.** AI assistant, faculty-level dashboard, the faculty's departments (with
detail views), schedules, exams, and account settings.

**Administrator.** AI assistant, system dashboard, and full management of users
(students, professors, deans), courses, course sections, semesters, schedules,
announcements, FAQs, the document knowledge base, and system analytics.

Every role also has the **embedded AI assistant** as its landing page (Section 6.7),
which is the feature that most distinguishes this platform from a conventional
portal.

## 6.7 The Embedded AI Assistant

Each role has its own assistant page (`StudentChatPage`, `ProfessorAssistantPage`,
and so on), all built from a shared set of chat components — the message list,
message bubbles, a typing indicator, suggestion chips, and a session sidebar for
past conversations. A user types or speaks a question and receives an answer
streamed from the backend's role-appropriate agent.

Two points are worth highlighting:

- **Safe rendering of AI output.** The assistant's answers may contain light
  formatting, so before any AI-generated content is rendered it is sanitised with
  **DOMPurify**, which strips everything except a small allow-list of safe tags
  (Listing 6.3). This prevents any possibility of script injection through the
  model's output.
- **Voice interaction.** The assistant supports voice: the browser records the
  question, sends it to the backend voice endpoint, and plays back the spoken
  answer — the same voice pipeline the kiosk uses.

```
export function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'br', 'p', 'ul', 'ol', 'li', 'code', 'pre'],
    ALLOWED_ATTR: [],
  })
}
```
**Listing 6.3 — Sanitising AI-generated HTML before rendering (`src/lib/security.ts`).**

## 6.8 User Interface, Theming, and Accessibility

The interface is styled with **Tailwind CSS** and built on **Radix UI** primitives
(dialogs, dropdown menus, tabs, tooltips, and so on), which provide accessible,
keyboard-navigable behaviour out of the box. A shared component library
(`components/ui/`) wraps these primitives into the application's own buttons, cards,
tables, and form controls, giving a consistent look across all five portals under a
unified Islamic University of Lebanon theme. Light and dark modes are supported via
`next-themes`, data visualisations (the admin analytics and the student skills
radar) are drawn with **Recharts**, and the layout is responsive so the portals work
on both desktop and smaller screens. Pages are **lazy-loaded** (code-split) so each
portal only downloads the code it needs, keeping the initial load fast.

## 6.9 Security on the Client Side

The frontend applies several client-side safeguards, while always treating the
backend as the real security boundary:

- **Output sanitisation** of all AI-generated content with DOMPurify (Section 6.7),
  guarding against cross-site scripting.
- **Automatic token handling** and forced logout on an expired or invalid token
  (Section 6.4).
- **Route guards** that redirect unauthenticated or unauthorised users away from
  protected pages.

It is important to note that these client-side checks are for user experience and
defence-in-depth only; **the authoritative access control is enforced on the server
by the Permission Firewall** (Chapter 5). The frontend never decides what data a
user may see — it only renders what the backend, after verifying the user's token
and role, agrees to return.

## 6.10 Summary

The web application presents all five roles with a single, coherent interface built
on React and TypeScript. Its role-agnostic routing renders the right page per role
from one shared set of URLs and lets multi-role users work across all their roles in
one session; a Zustand store and Axios interceptors manage the authenticated,
multi-role session; and TanStack React Query keeps the UI synchronised with the
backend. Every role lands on an embedded AI assistant whose output is safely
sanitised and which also speaks, mirroring the kiosk. Throughout, the client applies
sensible safeguards while deferring all authoritative access control to the backend.

---

## What to include in this chapter (figures and code)

**Code listings (already embedded — your real code):**
- Listing 6.1 — role-agnostic route entries
- Listing 6.2 — Axios interceptors (token + expiry)
- Listing 6.3 — DOMPurify sanitisation

**Figure to add (already referenced in the text):**
- **Figure 6.1 — Role-agnostic routing** (§6.3) → file `fig-6-1-routing.png`

> Screenshots of each role's pages (student portal, professor portal, the AI
> assistant, admin dashboard, etc.) belong in the **Results / Testing** chapter, the
> same way the Market Root sample places its interface screenshots in its Chapter 6.
> Remember to reference every screenshot in the text there ("…as shown in Figure
> X…") and to caption each one.
