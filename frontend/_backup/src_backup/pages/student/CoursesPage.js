import React, { useState, useEffect } from 'react';
import { getCourses } from '../../api/student';
import { FiBook, FiFilter } from 'react-icons/fi';

const STATUS_STYLES = {
  enrolled:  { bg: 'bg-blue-100',   text: 'text-blue-700',   label: 'Enrolled' },
  completed: { bg: 'bg-green-100',  text: 'text-green-700',  label: 'Completed' },
  dropped:   { bg: 'bg-gray-100',   text: 'text-gray-600',   label: 'Dropped' },
  failed:    { bg: 'bg-red-100',    text: 'text-red-700',    label: 'Failed' },
};

const GRADE_COLOR = (g) => {
  if (!g) return 'text-gray-400';
  if (g.startsWith('A')) return 'text-green-600 font-bold';
  if (g.startsWith('B')) return 'text-blue-600 font-bold';
  if (g.startsWith('C')) return 'text-yellow-600 font-bold';
  return 'text-red-600 font-bold';
};

const CoursesPage = () => {
  const [courses, setCourses]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('all'); // all | enrolled | completed
  const [semester, setSemester] = useState('all');

  useEffect(() => {
    setLoading(true);
    getCourses().then(setCourses).finally(() => setLoading(false));
  }, []);

  const semesters = ['all', ...new Set(courses.map((c) => c.semester))];

  const filtered = courses.filter((c) => {
    const statusOk   = filter === 'all'  || c.status === filter;
    const semesterOk = semester === 'all' || c.semester === semester;
    return statusOk && semesterOk;
  });

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">My Courses</h1>
          <p className="text-sm text-gray-500 mt-0.5">{courses.length} courses total</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-5">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
            <FiFilter className="w-4 h-4 text-gray-400" />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="text-sm text-gray-700 bg-transparent focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="enrolled">Enrolled</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="text-sm text-gray-700 bg-transparent focus:outline-none"
            >
              {semesters.map((s) => (
                <option key={s} value={s}>{s === 'all' ? 'All Semesters' : s}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.length === 0 && (
              <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
                <FiBook className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No courses match your filters.</p>
              </div>
            )}
            {filtered.map((c) => {
              const style = STATUS_STYLES[c.status] || STATUS_STYLES.enrolled;
              return (
                <div key={c.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <FiBook className="w-6 h-6 text-primary-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-primary-600 bg-primary-50 px-2 py-0.5 rounded">{c.course_code}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>{style.label}</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-800 mt-0.5">{c.course_name}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-xs text-gray-500">
                      <span>{c.credits} credits</span>
                      <span>{c.semester}</span>
                      {c.instructor && <span>{c.instructor}</span>}
                      {c.room && <span>Room {c.room}</span>}
                    </div>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className={`text-xl ${GRADE_COLOR(c.grade)}`}>
                      {c.grade || (c.status === 'enrolled' ? '—' : 'N/A')}
                    </p>
                    <p className="text-xs text-gray-400">{c.grade ? 'Grade' : c.status === 'enrolled' ? 'In progress' : ''}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CoursesPage;
