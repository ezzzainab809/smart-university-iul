import React, { useState, useEffect } from 'react';
import { getDegreeProgress, getGPA } from '../../api/student';
import { FiCheckCircle, FiCircle, FiStar } from 'react-icons/fi';

const StatCard = ({ label, value, sub, color = 'primary' }) => {
  const colors = {
    primary: 'bg-primary-50 text-primary-700 border-primary-100',
    green:   'bg-green-50  text-green-700  border-green-100',
    yellow:  'bg-yellow-50 text-yellow-700 border-yellow-100',
    purple:  'bg-purple-50 text-purple-700 border-purple-100',
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-sm font-medium mt-0.5">{label}</p>
      {sub && <p className="text-xs opacity-70 mt-0.5">{sub}</p>}
    </div>
  );
};

const DegreeProgressPage = () => {
  const [progress, setProgress] = useState(null);
  const [gpa, setGpa]           = useState(null);
  const [loading, setLoading]   = useState(true);
  const [tab, setTab]           = useState('required'); // required | elective

  useEffect(() => {
    Promise.all([getDegreeProgress(), getGPA()])
      .then(([p, g]) => { setProgress(p); setGpa(g); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const pct = progress?.completion_percentage || 0;
  const remaining = progress?.remaining_courses || [];
  const required  = remaining.filter((c) => !c.is_elective);
  const elective  = remaining.filter((c) =>  c.is_elective);

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Degree Progress</h1>
          <p className="text-sm text-gray-500 mt-0.5">{progress?.degree_plan_name}</p>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="GPA"          value={gpa?.gpa?.toFixed(2) || '—'} sub="out of 4.0"               color="primary" />
          <StatCard label="Credits Done" value={progress?.credits_completed}  sub={`of ${progress?.total_credits_required}`} color="green" />
          <StatCard label="Credits Earned" value={gpa?.total_credits_earned}  sub="passing grades"           color="purple" />
          <StatCard label="Completion"   value={`${pct.toFixed(1)}%`}         sub="degree progress"          color="yellow" />
        </div>

        {/* Progress ring + bar */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* SVG Ring */}
            <div className="relative flex-shrink-0">
              <svg width="160" height="160" className="-rotate-90">
                <circle cx="80" cy="80" r="68" fill="none" stroke="#e5e7eb" strokeWidth="14" />
                <circle
                  cx="80" cy="80" r="68" fill="none"
                  stroke="#2563eb" strokeWidth="14"
                  strokeDasharray={`${2 * Math.PI * 68}`}
                  strokeDashoffset={`${2 * Math.PI * 68 * (1 - pct / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-primary-700">{pct.toFixed(0)}%</span>
                <span className="text-xs text-gray-400">complete</span>
              </div>
            </div>

            {/* Breakdown bars */}
            <div className="flex-1 w-full space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600 font-medium">Credits Completed</span>
                  <span className="text-gray-800 font-semibold">{progress?.credits_completed} / {progress?.total_credits_required}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div
                    className="bg-primary-500 h-3 rounded-full transition-all duration-1000"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600 font-medium">Remaining Required</span>
                  <span className="text-gray-800 font-semibold">{required.length} courses</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div
                    className="bg-orange-400 h-3 rounded-full"
                    style={{ width: `${(required.length / (required.length + (progress?.credits_completed / 3 || 1))) * 100}%` }}
                  />
                </div>
              </div>

              {gpa?.gpa >= 2.0 ? (
                <div className="flex items-center gap-2 text-green-600 text-sm">
                  <FiCheckCircle className="w-4 h-4" />
                  <span>GPA requirement met (≥ 2.0)</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-red-500 text-sm">
                  <FiCircle className="w-4 h-4" />
                  <span>GPA below minimum requirement</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Remaining courses */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex border-b border-gray-100">
            {['required', 'elective'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-3 text-sm font-medium transition ${
                  tab === t ? 'text-primary-700 border-b-2 border-primary-600' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {t === 'required' ? `Required (${required.length})` : `Electives (${elective.length})`}
              </button>
            ))}
          </div>
          <div className="divide-y divide-gray-50">
            {(tab === 'required' ? required : elective).map((c) => (
              <div key={c.course_id} className="flex items-center gap-3 px-5 py-3">
                <FiCircle className="w-4 h-4 text-gray-300 flex-shrink-0" />
                <div className="flex-1">
                  <span className="text-xs font-mono text-primary-600 font-semibold mr-2">{c.course_code}</span>
                  <span className="text-sm text-gray-700">{c.course_name}</span>
                </div>
                <span className="text-xs text-gray-400">{c.credits} cr</span>
              </div>
            ))}
            {(tab === 'required' ? required : elective).length === 0 && (
              <div className="flex items-center gap-2 px-5 py-6 text-green-600">
                <FiStar className="w-5 h-5" />
                <p className="text-sm">All {tab} requirements met!</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DegreeProgressPage;
