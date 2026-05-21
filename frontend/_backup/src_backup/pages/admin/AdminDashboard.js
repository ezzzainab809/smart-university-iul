import React, { useState, useEffect } from 'react';
import { getStats } from '../../api/admin';
import { FiUsers, FiBook, FiGrid, FiMessageSquare, FiBell } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color }) => {
  const colors = {
    blue:   'bg-blue-50 text-blue-600 border-blue-100',
    green:  'bg-green-50 text-green-600 border-green-100',
    purple: 'bg-purple-50 text-purple-600 border-purple-100',
    orange: 'bg-orange-50 text-orange-600 border-orange-100',
    pink:   'bg-pink-50 text-pink-600 border-pink-100',
  };
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${colors[color]}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value?.toLocaleString() ?? '—'}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
};

const AdminDashboard = () => {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStats().then(setStats).finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-6 py-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Islamic University of Lebanon — Smart Assistant Overview</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard icon={FiUsers}        label="Total Students"        value={stats?.total_students}        color="blue"   />
          <StatCard icon={FiBook}         label="Total Courses"         value={stats?.total_courses}         color="green"  />
          <StatCard icon={FiGrid}         label="Departments"           value={stats?.total_departments}     color="purple" />
          <StatCard icon={FiMessageSquare}label="Total Conversations"   value={stats?.total_conversations}   color="orange" />
          <StatCard icon={FiBell}         label="Active Announcements"  value={stats?.active_announcements}  color="pink"   />
        </div>
      )}

      <div className="mt-8 bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-base font-semibold text-gray-800 mb-4">Quick Links</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { to: '/admin/courses',       label: 'Manage Courses',       icon: FiBook },
            { to: '/admin/schedules',     label: 'Manage Schedules',     icon: FiGrid },
            { to: '/admin/announcements', label: 'Announcements',        icon: FiBell },
            { to: '/admin/faqs',          label: 'FAQs',                 icon: FiMessageSquare },
            { to: '/admin/documents',     label: 'Upload Documents',     icon: FiBook },
            { to: '/admin/analytics',     label: 'View Analytics',       icon: FiGrid },
          ].map((l) => (
            <a
              key={l.to}
              href={l.to}
              className="flex items-center gap-3 px-4 py-3 border border-gray-100 rounded-lg hover:bg-orange-50 hover:border-orange-200 transition group"
            >
              <l.icon className="w-4 h-4 text-gray-400 group-hover:text-orange-500 transition" />
              <span className="text-sm text-gray-700 group-hover:text-orange-700">{l.label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
