import React, { useState } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  FiGrid, FiBook, FiCalendar, FiBell, FiHelpCircle,
  FiUpload, FiBarChart2, FiLogOut, FiMenu, FiShield,
} from 'react-icons/fi';

const NAV = [
  { to: '/admin/dashboard',      icon: FiGrid,      label: 'Dashboard' },
  { to: '/admin/courses',        icon: FiBook,      label: 'Courses' },
  { to: '/admin/schedules',      icon: FiCalendar,  label: 'Schedules' },
  { to: '/admin/announcements',  icon: FiBell,      label: 'Announcements' },
  { to: '/admin/faqs',           icon: FiHelpCircle,label: 'FAQs' },
  { to: '/admin/documents',      icon: FiUpload,    label: 'Documents' },
  { to: '/admin/analytics',      icon: FiBarChart2, label: 'Analytics' },
];

const AdminLayout = () => {
  const { logout } = useAuth();
  const navigate   = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => { logout(); navigate('/admin/login'); };

  const Sidebar = () => (
    <aside className="flex flex-col h-full w-64 bg-gray-900 text-white">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-gray-700">
        <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <FiShield className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold leading-tight">IUL Admin</p>
          <p className="text-xs text-gray-400">Management Portal</p>
        </div>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-orange-500 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              }`
            }
          >
            <Icon className="w-5 h-5 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 pb-4 border-t border-gray-700 pt-4">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
        >
          <FiLogOut className="w-5 h-5" />
          Logout
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      <div className="hidden md:flex flex-shrink-0">
        <Sidebar />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50"><Sidebar /></div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200">
          <button onClick={() => setSidebarOpen(true)} className="text-gray-600">
            <FiMenu className="w-6 h-6" />
          </button>
          <span className="font-semibold text-gray-800">IUL Admin</span>
          <div />
        </header>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
