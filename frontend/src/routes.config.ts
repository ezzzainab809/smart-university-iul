import { lazy } from 'react'
import type { ComponentType } from 'react'

/**
 * Central route registry for the whole app.
 *
 * Paths are ROLE-AGNOSTIC (no `/admin`, `/student`, … prefixes). A page is shown
 * to a user when the user holds at least one role listed in `permissions`.
 *
 * Several concepts (dashboard, courses, assistant, …) render a *different*
 * component per role, so the same `path` may appear multiple times — once per
 * role, each with its own `component`. Use `resolveRoute(path, roles)` to pick
 * the correct entry for the current user; a multi-role user therefore reaches
 * the UNION of every path their roles allow.
 *
 * NOTE: the app's real roles are used below. The "doctor" in the brief was a
 * placeholder — rename the `Role` union here if you want different identifiers.
 */
export type Role = 'student' | 'professor' | 'department_head' | 'dean' | 'admin'

export interface AppRoute {
  /** Role-agnostic URL, e.g. "/courses" (no role prefix). */
  path: string
  /** Page component to render. */
  component: ComponentType
  /** Roles allowed to access this entry. Empty array = public (no auth). */
  permissions: Role[]
  /** Toggle a route on/off without deleting it. */
  enabled: boolean
  /** Rendered outside the authenticated portal shell (home, login, …). */
  public?: boolean
}

// ─── Lazy-loaded pages ────────────────────────────────────────────────────────
const HomePage = lazy(() => import('@/pages/home-page'))
const FacultyDetailPage = lazy(() => import('@/pages/faculty-detail-page'))
const LoginPage = lazy(() => import('@/pages/login-page'))
const AccountPage = lazy(() => import('@/pages/student/account-page'))

// Student
const StudentChatPage = lazy(() => import('@/pages/student/chat-page'))
const StudentSchedulePage = lazy(() => import('@/pages/student/schedule-page'))
const StudentCoursesPage = lazy(() => import('@/pages/student/courses-page'))
const DegreeProgressPage = lazy(() => import('@/pages/student/degree-progress-page'))
const CoursePlannerPage = lazy(() => import('@/pages/student/course-planner-page'))
const SkillsPage = lazy(() => import('@/pages/student/skills-page'))
const StudentExamsPage = lazy(() => import('@/pages/student/exams-page'))
const TranscriptPage = lazy(() => import('@/pages/student/transcript-page'))
const FeesPage = lazy(() => import('@/pages/student/fees-page'))
const RegistrationPage = lazy(() => import('@/pages/student/registration-page'))
const StudentAttendancePage = lazy(() => import('@/pages/student/attendance-page'))
const StudentMaterialsPage = lazy(() => import('@/pages/student/materials-page'))

// Professor
const ProfessorAssistantPage = lazy(() => import('@/pages/professor/assistant-page'))
const ProfessorDashboard = lazy(() => import('@/pages/professor/professor-dashboard'))
const ProfessorCoursesPage = lazy(() => import('@/pages/professor/courses-page'))
const CourseStudentsPage = lazy(() => import('@/pages/professor/course-students-page'))
const StudentAcademicPage = lazy(() => import('@/pages/professor/student-academic-page'))
const ProfessorSchedulePage = lazy(() => import('@/pages/professor/schedule-page'))
const ProfessorAttendancePage = lazy(() => import('@/pages/professor/attendance-page'))
const ProfessorExamsPage = lazy(() => import('@/pages/professor/exams-page'))
const ProfessorMaterialsPage = lazy(() => import('@/pages/professor/materials-page'))

// Department Head (HoD)
const HodAssistantPage = lazy(() => import('@/pages/hod/assistant-page'))
const HodDashboardPage = lazy(() => import('@/pages/hod/dashboard-page'))
const HodProfessorsPage = lazy(() => import('@/pages/hod/professors-page'))
const HodProfessorDetailPage = lazy(() => import('@/pages/hod/professor-detail-page'))
const HodStudentsPage = lazy(() => import('@/pages/hod/students-page'))
const HodStudentDetailPage = lazy(() => import('@/pages/hod/student-detail-page'))
const HodCoursesPage = lazy(() => import('@/pages/hod/course-page'))
const HodCourseDetailPage = lazy(() => import('@/pages/hod/course-detail-page'))
const HodSchedulePage = lazy(() => import('@/pages/hod/schedule-page'))
const HodExamsPage = lazy(() => import('@/pages/hod/exams-page'))

// Dean
const DeanAssistantPage = lazy(() => import('@/pages/dean/assistant-page'))
const DeanDashboardPage = lazy(() => import('@/pages/dean/dashboard-page'))
const DeanDepartmentsPage = lazy(() => import('@/pages/dean/departments-page'))
const DeanDepartmentDetailPage = lazy(() => import('@/pages/dean/department-detail-page'))
const DeanSchedulePage = lazy(() => import('@/pages/dean/schedule-page'))
const DeanExamsPage = lazy(() => import('@/pages/dean/exams-page'))

// Admin
const AdminChatPage = lazy(() => import('@/pages/admin/admin-chat-page'))
const AdminDashboard = lazy(() => import('@/pages/admin/admin-dashboard'))
const CoursesAdminPage = lazy(() => import('@/pages/admin/courses-admin-page'))
const StudentsAdminPage = lazy(() => import('@/pages/admin/students-admin-page'))
const ProfessorsAdminPage = lazy(() => import('@/pages/admin/professors-admin-page'))
const DeansAdminPage = lazy(() => import('@/pages/admin/deans-admin-page'))
const SchedulesAdminPage = lazy(() => import('@/pages/admin/schedules-admin-page'))
const SemestersAdminPage = lazy(() => import('@/pages/admin/semesters-admin-page'))
const CourseSectionsAdminPage = lazy(() => import('@/pages/admin/course-sections-admin-page'))
const AnnouncementsAdminPage = lazy(() => import('@/pages/admin/announcements-admin-page'))
const FAQsAdminPage = lazy(() => import('@/pages/admin/faqs-admin-page'))
const DocumentsAdminPage = lazy(() => import('@/pages/admin/documents-admin-page'))
const AnalyticsPage = lazy(() => import('@/pages/admin/analytics-page'))

// Convenience role groups
const ALL: Role[] = ['student', 'professor', 'department_head', 'dean', 'admin']

// ─── Route registry ────────────────────────────────────────────────────────────
export const routes: AppRoute[] = [
  // ---- Public (no auth) ----
  { path: '/', component: HomePage, permissions: [], enabled: true, public: true },
  { path: '/faculties/:slug', component: FacultyDetailPage, permissions: [], enabled: true, public: true },
  { path: '/login', component: LoginPage, permissions: [], enabled: true, public: true },

  // ---- AI Assistant (one per role) ----
  { path: '/assistant', component: StudentChatPage, permissions: ['student'], enabled: true },
  { path: '/assistant', component: ProfessorAssistantPage, permissions: ['professor'], enabled: true },
  { path: '/assistant', component: HodAssistantPage, permissions: ['department_head'], enabled: true },
  { path: '/assistant', component: DeanAssistantPage, permissions: ['dean'], enabled: true },
  { path: '/assistant', component: AdminChatPage, permissions: ['admin'], enabled: true },

  // ---- Dashboard / Overview ----
  { path: '/dashboard', component: ProfessorDashboard, permissions: ['professor'], enabled: true },
  { path: '/dashboard', component: HodDashboardPage, permissions: ['department_head'], enabled: true },
  { path: '/dashboard', component: DeanDashboardPage, permissions: ['dean'], enabled: true },
  { path: '/dashboard', component: AdminDashboard, permissions: ['admin'], enabled: true },

  // ---- Courses ----
  { path: '/courses', component: StudentCoursesPage, permissions: ['student'], enabled: true },
  { path: '/courses', component: ProfessorCoursesPage, permissions: ['professor'], enabled: true },
  { path: '/courses', component: HodCoursesPage, permissions: ['department_head'], enabled: true },
  { path: '/courses', component: CoursesAdminPage, permissions: ['admin'], enabled: true },
  { path: '/courses/:id', component: HodCourseDetailPage, permissions: ['department_head'], enabled: true },
  { path: '/courses/:courseId/students', component: CourseStudentsPage, permissions: ['professor'], enabled: true },

  // ---- Schedule ----
  { path: '/schedule', component: StudentSchedulePage, permissions: ['student'], enabled: true },
  { path: '/schedule', component: ProfessorSchedulePage, permissions: ['professor'], enabled: true },
  { path: '/schedule', component: HodSchedulePage, permissions: ['department_head'], enabled: true },
  { path: '/schedule', component: DeanSchedulePage, permissions: ['dean'], enabled: true },
  { path: '/schedule', component: SchedulesAdminPage, permissions: ['admin'], enabled: true },

  // ---- Exams ----
  { path: '/exams', component: StudentExamsPage, permissions: ['student'], enabled: true },
  { path: '/exams', component: ProfessorExamsPage, permissions: ['professor'], enabled: true },
  { path: '/exams', component: HodExamsPage, permissions: ['department_head'], enabled: true },
  { path: '/exams', component: DeanExamsPage, permissions: ['dean'], enabled: true },

  // ---- Attendance ----
  { path: '/attendance', component: StudentAttendancePage, permissions: ['student'], enabled: true },
  { path: '/attendance', component: ProfessorAttendancePage, permissions: ['professor'], enabled: true },

  // ---- Materials ----
  { path: '/materials', component: StudentMaterialsPage, permissions: ['student'], enabled: true },
  { path: '/materials', component: ProfessorMaterialsPage, permissions: ['professor'], enabled: true },

  // ---- Students directory ----
  { path: '/students', component: HodStudentsPage, permissions: ['department_head'], enabled: true },
  { path: '/students', component: StudentsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/students/:id', component: HodStudentDetailPage, permissions: ['department_head'], enabled: true },
  { path: '/students/:studentId/academic', component: StudentAcademicPage, permissions: ['professor'], enabled: true },

  // ---- Professors directory ----
  { path: '/professors', component: HodProfessorsPage, permissions: ['department_head'], enabled: true },
  { path: '/professors', component: ProfessorsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/professors/:id', component: HodProfessorDetailPage, permissions: ['department_head'], enabled: true },

  // ---- Student-only ----
  { path: '/registration', component: RegistrationPage, permissions: ['student'], enabled: true },
  { path: '/progress', component: DegreeProgressPage, permissions: ['student'], enabled: true },
  { path: '/planner', component: CoursePlannerPage, permissions: ['student'], enabled: true },
  { path: '/skills', component: SkillsPage, permissions: ['student'], enabled: true },
  { path: '/transcript', component: TranscriptPage, permissions: ['student'], enabled: true },
  { path: '/fees', component: FeesPage, permissions: ['student'], enabled: true },

  // ---- Dean-only ----
  { path: '/departments', component: DeanDepartmentsPage, permissions: ['dean'], enabled: true },
  { path: '/departments/:id', component: DeanDepartmentDetailPage, permissions: ['dean'], enabled: true },

  // ---- Admin-only ----
  { path: '/deans', component: DeansAdminPage, permissions: ['admin'], enabled: true },
  { path: '/semesters', component: SemestersAdminPage, permissions: ['admin'], enabled: true },
  { path: '/course-sections', component: CourseSectionsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/announcements', component: AnnouncementsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/faqs', component: FAQsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/documents', component: DocumentsAdminPage, permissions: ['admin'], enabled: true },
  { path: '/analytics', component: AnalyticsPage, permissions: ['admin'], enabled: true },

  // ---- Shared ----
  { path: '/account', component: AccountPage, permissions: ALL, enabled: true },
]

// ─── Access helpers ────────────────────────────────────────────────────────────

/** When two roles claim the same path, the higher-priority role's page wins. */
export const ROLE_PRIORITY: Role[] = ['admin', 'dean', 'department_head', 'professor', 'student']

/** Where each role lands right after login. */
export const DEFAULT_PATH_BY_ROLE: Record<Role, string> = {
  student: '/assistant',
  professor: '/assistant',
  department_head: '/assistant',
  dean: '/dashboard',
  admin: '/assistant',
}

/** True if any of the user's roles is allowed on this route (or it's public). */
export function canAccess(route: AppRoute, roles: Role[]): boolean {
  if (!route.enabled) return false
  if (route.public || route.permissions.length === 0) return true
  return route.permissions.some((p) => roles.includes(p))
}

/** All enabled routes the user can reach — the UNION across all their roles. */
export function accessibleRoutes(roles: Role[]): AppRoute[] {
  return routes.filter((r) => canAccess(r, roles))
}

/**
 * Pick the single entry to render for `path` given the user's roles. When
 * multiple roles map the same path to different components, the highest-priority
 * role (see ROLE_PRIORITY) decides which component renders.
 */
export function resolveRoute(path: string, roles: Role[]): AppRoute | undefined {
  const matches = routes.filter((r) => r.path === path && canAccess(r, roles))
  if (matches.length <= 1) return matches[0]
  for (const role of ROLE_PRIORITY) {
    if (!roles.includes(role)) continue
    const hit = matches.find((r) => r.permissions.includes(role))
    if (hit) return hit
  }
  return matches[0]
}

/** Landing path for a (possibly multi-role) user, by role priority. */
export function defaultPathForRoles(roles: Role[]): string {
  for (const role of ROLE_PRIORITY) {
    if (roles.includes(role)) return DEFAULT_PATH_BY_ROLE[role]
  }
  return '/'
}
