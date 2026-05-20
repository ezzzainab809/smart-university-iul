import React, { useState, useEffect } from 'react';
import { getStats } from '../../api/admin';
import { FiMessageSquare, FiUsers, FiBell, FiTrendingUp } from 'react-icons/fi';

// Mock analytics data — replace with real API when backend is ready
const TOP_QUESTIONS = [
  { question: 'What is my current GPA?',                    count: 342, pct: 92 },
  { question: 'When is my next exam?',                      count: 298, pct: 80 },
  { question: 'What courses am I enrolled in?',             count: 251, pct: 67 },
  { question: 'How many credits do I need to graduate?',    count: 210, pct: 56 },
  { question: 'What are the library hours?',                count: 187, pct: 50 },
  { question: 'How do I request a transcript?',             count: 156, pct: 42 },
  { question: 'What is the grading scale?',                 count: 134, pct: 36 },
  { question: 'When is the registration deadline?',         count: 112, pct: 30 },
];

const DAILY_CONVERSATIONS = [
  { day: 'Mon', count: 82 },
  { day: 'Tue', count: 95 },
  { day: 'Wed', count: 110 },
  { day: 'Thu', count: 74 },
  { day: 'Fri', count: 88 },
  { day: 'Sat', count: 34 },
  { day: 'Sun', count: 12 },
];

const MAX_DAILY = Math.max(...DAILY_CONVERSATIONS.map((d) => d.count));

const AnalyticsPage = () => {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStats().then(setStats).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="px-6 py-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Usage statistics for the Smart University Assistant</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { icon: FiMessageSquare, label: 'Total Conversations', value: stats?.total_conversations?.toLocaleString(), color: 'text-orange-600 bg-orange-50 border-orange-100' },
          { icon: FiUsers,         label: 'Active Students',     value: stats?.total_students?.toLocaleString(),      color: 'text-blue-600 bg-blue-50 border-blue-100' },
          { icon: FiTrendingUp,    label: 'Avg / Day',           value: '176',                                        color: 'text-green-600 bg-green-50 border-green-100' },
          { icon: FiBell,          label: 'Unanswered Queries',  value: '23',                                         color: 'text-red-600 bg-red-50 border-red-100' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Daily conversations bar chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Conversations This Week</h2>
          <div className="flex items-end gap-3 h-40">
            {DAILY_CONVERSATIONS.map(({ day, count }) => (
              <div key={day} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-xs text-gray-500">{count}</span>
                <div
                  className="w-full bg-orange-400 rounded-t-md transition-all duration-500"
                  style={{ height: `${(count / MAX_DAILY) * 120}px` }}
                />
                <span className="text-xs text-gray-400">{day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top questions */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Most Asked Questions</h2>
          <div className="space-y-3">
            {TOP_QUESTIONS.map(({ question, count, pct }, i) => (
              <div key={question}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-gray-600 truncate flex-1 pr-2">
                    <span className="text-gray-400 mr-1">{i + 1}.</span>
                    {question}
                  </span>
                  <span className="text-xs font-medium text-gray-700 flex-shrink-0">{count}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-1.5">
                  <div
                    className="bg-orange-400 h-1.5 rounded-full transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Unanswered queries */}
      <div className="mt-6 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h2 className="text-sm font-semibold text-gray-800 mb-4">Recently Unanswered Queries</h2>
        <div className="space-y-2">
          {[
            'What is the scholarship deadline for 2026-2027?',
            'Can I take more than 21 credits this semester?',
            'Where is the student counseling office?',
          ].map((q) => (
            <div key={q} className="flex items-center gap-3 px-3 py-2.5 bg-red-50 border border-red-100 rounded-lg">
              <div className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />
              <p className="text-sm text-gray-700">{q}</p>
              <span className="ml-auto text-xs text-red-500 flex-shrink-0">No answer found</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">Add relevant content to your knowledge base to handle these queries.</p>
      </div>
    </div>
  );
};

export default AnalyticsPage;
