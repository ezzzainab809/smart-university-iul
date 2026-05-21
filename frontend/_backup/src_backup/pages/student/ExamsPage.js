import React, { useState, useEffect } from 'react';
import { getExams } from '../../api/student';
import { FiCalendar, FiClock, FiMapPin } from 'react-icons/fi';

const TYPE_STYLES = {
  midterm: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Midterm' },
  final:   { bg: 'bg-red-100',   text: 'text-red-700',    label: 'Final'   },
  quiz:    { bg: 'bg-blue-100',  text: 'text-blue-700',   label: 'Quiz'    },
};

const daysUntil = (dateStr) => {
  const now   = new Date();
  const exam  = new Date(dateStr);
  const diff  = Math.ceil((exam - now) / (1000 * 60 * 60 * 24));
  if (diff < 0)  return { label: 'Past',       color: 'text-gray-400' };
  if (diff === 0) return { label: 'Today!',    color: 'text-red-600 font-bold' };
  if (diff <= 7)  return { label: `${diff}d`,  color: 'text-orange-600 font-semibold' };
  return             { label: `${diff}d`,       color: 'text-gray-500' };
};

const ExamsPage = () => {
  const [exams, setExams]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('all');
  const [semester, setSemester] = useState('Spring 2026');

  useEffect(() => {
    setLoading(true);
    getExams(semester).then(setExams).finally(() => setLoading(false));
  }, [semester]);

  const filtered = filter === 'all' ? exams : exams.filter((e) => e.exam_type === filter);
  const sorted   = [...filtered].sort((a, b) => new Date(a.exam_date) - new Date(b.exam_date));

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Exam Schedule</h1>
            <p className="text-sm text-gray-500 mt-0.5">{exams.length} exams this semester</p>
          </div>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option>Spring 2026</option>
            <option>Fall 2025</option>
          </select>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-5">
          {['all', 'midterm', 'final', 'quiz'].map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-4 py-1.5 text-sm rounded-full border transition ${
                filter === t
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-primary-300'
              }`}
            >
              {t === 'all' ? 'All' : TYPE_STYLES[t]?.label || t}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-left">
                  <th className="px-4 py-3 font-semibold text-gray-600">Course</th>
                  <th className="px-4 py-3 font-semibold text-gray-600">Type</th>
                  <th className="px-4 py-3 font-semibold text-gray-600">Date</th>
                  <th className="px-4 py-3 font-semibold text-gray-600">Time</th>
                  <th className="px-4 py-3 font-semibold text-gray-600">Location</th>
                  <th className="px-4 py-3 font-semibold text-gray-600 text-right">In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sorted.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-400">No exams found.</td>
                  </tr>
                )}
                {sorted.map((e) => {
                  const ts = TYPE_STYLES[e.exam_type] || { bg: 'bg-gray-100', text: 'text-gray-600', label: e.exam_type };
                  const { label: dayLabel, color: dayColor } = daysUntil(e.exam_date);
                  return (
                    <tr key={e.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800">{e.course_code}</p>
                        <p className="text-xs text-gray-500">{e.course_name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${ts.bg} ${ts.text}`}>{ts.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-gray-700">
                          <FiCalendar className="w-3.5 h-3.5 text-gray-400" />
                          {new Date(e.exam_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-gray-700">
                          <FiClock className="w-3.5 h-3.5 text-gray-400" />
                          {e.start_time} – {e.end_time}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-gray-600">
                          <FiMapPin className="w-3.5 h-3.5 text-gray-400" />
                          {e.location}
                        </div>
                      </td>
                      <td className={`px-4 py-3 text-right font-medium ${dayColor}`}>{dayLabel}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExamsPage;
