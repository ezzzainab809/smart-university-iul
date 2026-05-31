import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { ThemeProvider } from '@/components/theme-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { queryClient } from '@/lib/query-client'
import { RequireStudent, RequireAdmin, RequireProfessor,  RequireDepartmentHead } from '@/components/layout/protected-route'
import StudentLayout from '@/components/layout/student-layout'
import AdminLayout from '@/components/layout/admin-layout'
import ProfessorLayout from '@/components/layout/professor-layout'
import HodLayout from '@/components/layout/hod-layout'

// Lazy load all pages for code splitting

const HomePage = lazy(() => import('@/pages/home-page'))
const LoginPage = lazy(() => import('@/pages/login-page'))
// Shared change-password page — same component, mounted under each portal.
const AccountPage = lazy(() => import('@/pages/student/account-page'))

const ChatPage = lazy(() => import('@/pages/student/chat-page'))
const SchedulePage = lazy(() => import('@/pages/student/schedule-page'))
const CoursesPage = lazy(() => import('@/pages/student/courses-page'))
const DegreeProgressPage = lazy(() => import('@/pages/student/degree-progress-page'))
const ExamsPage = lazy(() => import('@/pages/student/exams-page'))
const TranscriptPage = lazy(() => import('@/pages/student/transcript-page'))
const FeesPage = lazy(() => import('@/pages/student/fees-page'))
const RegistrationPage = lazy(() => import('@/pages/student/registration-page'))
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
const ProfessorDashboard = lazy(() => import('@/pages/professor/professor-dashboard'))
const ProfessorCoursesPage = lazy(() => import('@/pages/professor/courses-page'))
const CourseStudentsPage = lazy(() => import('@/pages/professor/course-students-page'))
const ProfessorSchedulePage = lazy(() => import('@/pages/professor/schedule-page'))
const StudentAcademicPage = lazy(() => import('@/pages/professor/student-academic-page'))
const AdminChatPage = lazy(() => import('@/pages/admin/admin-chat-page'))
const ProfessorAttendancePage = lazy(() => import('@/pages/professor/attendance-page'))
const StudentAttendancePage = lazy(() => import('@/pages/student/attendance-page'))
const ProfessorAssistantPage = lazy(() => import('@/pages/professor/assistant-page'))
const ProfessorExamsPage = lazy(() => import('@/pages/professor/exams-page'))
const ProfessorMaterialsPage = lazy(() => import('@/pages/professor/materials-page'))
const StudentMaterialsPage = lazy(() => import('@/pages/student/materials-page'))

const HodDashboardPage = lazy(() => import('@/pages/hod/dashboard-page'))
const HodProfessorsPage = lazy(() => import('@/pages/hod/professors-page'))
const HodProfessorDetailPage = lazy(() => import('@/pages/hod/professor-detail-page'))
const HodAssistantPage = lazy(() => import('@/pages/hod/assistant-page'))
const HodStudentsPage = lazy(() => import('@/pages/hod/students-page'))
const HodStudentDetailPage = lazy(() => import('@/pages/hod/student-detail-page'))
const HodCoursesPage = lazy(() => import('@/pages/hod/course-page'))
const HodCourseDetailPage = lazy(() => import('@/pages/hod/course-detail-page'))
const HodSchedulePage = lazy(() => import('@/pages/hod/schedule-page'))


function PageLoader() {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="animate-spin size-8 border-2 border-primary border-t-transparent rounded-full" />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public home page */}
                <Route path="/" element={<HomePage />} />

                {/* Auth */}
                <Route path="/login" element={<LoginPage role="student" />} />
                <Route path="/admin/login" element={<LoginPage role="admin" />} />
                <Route path="/professor/login" element={<LoginPage role="professor" />} />
                <Route path="/hod/login" element={<LoginPage role="department_head" />} />
                {/* Student */}
                <Route
                  path="/student"
                  element={<RequireStudent><StudentLayout /></RequireStudent>}
                >
                  <Route index element={<Navigate to="chat" replace />} />
                  <Route path="chat" element={<ChatPage />} />
                  <Route path="schedule" element={<SchedulePage />} />
                  <Route path="courses" element={<CoursesPage />} />
                  <Route path="progress" element={<DegreeProgressPage />} />
                  <Route path="transcript" element={<TranscriptPage />} />
                  <Route path="exams" element={<ExamsPage />} />
                  <Route path="registration" element={<RegistrationPage />} />
                  <Route path="fees" element={<FeesPage />} />
                  <Route path="attendance" element={<StudentAttendancePage />} />
                  <Route path="materials" element={<StudentMaterialsPage />} />
                  <Route path="account" element={<AccountPage />} />
                </Route>

                {/* Professor */}
                <Route
                  path="/professor"
                  element={<RequireProfessor><ProfessorLayout /></RequireProfessor>}
                >
                  <Route index element={<Navigate to="assistant" replace />} />
                  <Route path="dashboard" element={<ProfessorDashboard />} />
                  <Route path="courses" element={<ProfessorCoursesPage />} />
                  <Route path="courses/:courseId/students" element={<CourseStudentsPage />} />
                  <Route path="students/:studentId/academic" element={<StudentAcademicPage />} />
                  <Route path="schedule" element={<ProfessorSchedulePage />} />
                  <Route path="attendance" element={<ProfessorAttendancePage />} />
                  <Route path="exams" element={<ProfessorExamsPage />} />
                  <Route path="materials" element={<ProfessorMaterialsPage />} />
                  <Route path="assistant" element={<ProfessorAssistantPage />} />
                  <Route path="account" element={<AccountPage />} />
                </Route>

                {/* Admin */}
                <Route
                  path="/admin"
                  element={<RequireAdmin><AdminLayout /></RequireAdmin>}
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="courses" element={<CoursesAdminPage />} />
                  <Route path="students" element={<StudentsAdminPage />} />
                  <Route path="professors" element={<ProfessorsAdminPage />} />
                  <Route path="deans" element={<DeansAdminPage />} />
                  <Route path="schedules" element={<SchedulesAdminPage />} />
                  <Route path="semesters" element={<SemestersAdminPage />} />
                  <Route path="course-sections" element={<CourseSectionsAdminPage />} />
                  <Route path="announcements" element={<AnnouncementsAdminPage />} />
                  <Route path="faqs" element={<FAQsAdminPage />} />
                  <Route path="documents" element={<DocumentsAdminPage />} />
                  <Route path="analytics" element={<AnalyticsPage />} />
                  <Route path="assistant" element={<AdminChatPage />} />
                  <Route path="account" element={<AccountPage />} />
                </Route>
               {/* Department Head */}
                <Route
                  path="/hod"
                  element={<RequireDepartmentHead><HodLayout /></RequireDepartmentHead>}
                >
                   <Route index element={<Navigate to="assistant" replace />} />
                  <Route path="assistant" element={<HodAssistantPage />} />
                  <Route path="dashboard" element={<HodDashboardPage />} />
                  <Route path="professors" element={<HodProfessorsPage />} />
                  <Route path="professors/:id" element={<HodProfessorDetailPage />} />
                  <Route path="account" element={<AccountPage />} />
                  <Route path="students" element={<HodStudentsPage />} />
                  <Route path="students/:id" element={<HodStudentDetailPage />} />
                  <Route path="courses" element={<HodCoursesPage />} />
                  <Route path="courses/:id" element={<HodCourseDetailPage />} />
                  <Route path="schedule" element={<HodSchedulePage />} />

                </Route>

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
