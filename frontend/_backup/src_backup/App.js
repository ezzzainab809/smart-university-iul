import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RequireStudent, RequireAdmin } from './components/layout/ProtectedRoute';

// Layouts
import StudentLayout from './components/layout/StudentLayout';
import AdminLayout   from './components/layout/AdminLayout';

// Shared
import LoginPage from './pages/LoginPage';

// Student pages
import ChatPage          from './pages/student/ChatPage';
import SchedulePage      from './pages/student/SchedulePage';
import CoursesPage       from './pages/student/CoursesPage';
import DegreeProgressPage from './pages/student/DegreeProgressPage';
import ExamsPage         from './pages/student/ExamsPage';

// Admin pages
import AdminDashboard        from './pages/admin/AdminDashboard';
import CoursesAdminPage      from './pages/admin/CoursesAdminPage';
import SchedulesAdminPage    from './pages/admin/SchedulesAdminPage';
import AnnouncementsAdminPage from './pages/admin/AnnouncementsAdminPage';
import FAQsAdminPage         from './pages/admin/FAQsAdminPage';
import DocumentsAdminPage    from './pages/admin/DocumentsAdminPage';
import AnalyticsPage         from './pages/admin/AnalyticsPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Root redirect */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Auth */}
          <Route path="/login"        element={<LoginPage />} />
          <Route path="/admin/login"  element={<LoginPage isAdmin />} />

          {/* Student routes */}
          <Route
            path="/student"
            element={<RequireStudent><StudentLayout /></RequireStudent>}
          >
            <Route index element={<Navigate to="chat" replace />} />
            <Route path="chat"     element={<ChatPage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="courses"  element={<CoursesPage />} />
            <Route path="progress" element={<DegreeProgressPage />} />
            <Route path="exams"    element={<ExamsPage />} />
          </Route>

          {/* Admin routes */}
          <Route
            path="/admin"
            element={<RequireAdmin><AdminLayout /></RequireAdmin>}
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard"     element={<AdminDashboard />} />
            <Route path="courses"       element={<CoursesAdminPage />} />
            <Route path="schedules"     element={<SchedulesAdminPage />} />
            <Route path="announcements" element={<AnnouncementsAdminPage />} />
            <Route path="faqs"          element={<FAQsAdminPage />} />
            <Route path="documents"     element={<DocumentsAdminPage />} />
            <Route path="analytics"     element={<AnalyticsPage />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
