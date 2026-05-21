import React, { useState, useEffect } from 'react';
import { getSchedule } from '../../api/student';
import { FiClock, FiMapPin } from 'react-icons/fi';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const HOURS = Array.from({ length: 10 }, (_, i) => `${String(i + 8).padStart(2, '0')}:00`);

const COLORS = [
  { bg: 'bg-blue-100',   border: 'border-blue-400',   text: 'text-blue-800' },
  { bg: 'bg-green-100',  border: 'border-green-400',  text: 'text-green-800' },
  { bg: 'bg-purple-100', border: 'border-purple-400', text: 'text-purple-800' },
  { bg: 'bg-orange-100', border: 'border-orange-400', text: 'text-orange-800' },
  { bg: 'bg-pink-100',   border: 'border-pink-400',   text: 'text-pink-800' },
];

const courseColorMap = {};
let colorIndex = 0;
const getCourseColor = (code) => {
  if (!courseColorMap[code]) {
    courseColorMap[code] = COLORS[colorIndex % COLORS.length];
    colorIndex++;
  }
  return courseColorMap[code];
};

const timeToMinutes = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const CELL_HEIGHT = 60; // px per hour

const SchedulePage = () => {
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [semester, setSemester] = useState('Spring 2026');

  useEffect(() => {
    setLoading(true);
    getSchedule(semester).then(setSchedule).finally(() => setLoading(false));
  }, [semester]);

  // Group by day
  const byDay = {};
  DAYS.forEach((d) => (byDay[d] = []));
  schedule.forEach((s) => { if (byDay[s.day]) byDay[s.day].push(s); });

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Schedule</h1>
            <p className="text-sm text-gray-500 mt-0.5">Weekly timetable</p>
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

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            {/* List view for mobile */}
            <div className="md:hidden space-y-3">
              {DAYS.map((day) => (
                <div key={day} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-4 py-2.5 bg-primary-50 border-b border-primary-100">
                    <h3 className="text-sm font-semibold text-primary-800">{day}</h3>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {byDay[day].length === 0 ? (
                      <p className="px-4 py-3 text-sm text-gray-400">No classes</p>
                    ) : (
                      byDay[day].map((s) => {
                        const color = getCourseColor(s.course_code);
                        return (
                          <div key={s.id} className={`px-4 py-3 border-l-4 ${color.border}`}>
                            <p className={`text-sm font-semibold ${color.text}`}>{s.course_code}</p>
                            <p className="text-sm text-gray-700">{s.course_name}</p>
                            <div className="flex gap-4 mt-1 text-xs text-gray-500">
                              <span className="flex items-center gap-1"><FiClock className="w-3 h-3" />{s.start_time} – {s.end_time}</span>
                              <span className="flex items-center gap-1"><FiMapPin className="w-3 h-3" />Room {s.room}</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">{s.instructor}</p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Grid view for desktop */}
            <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
              <div className="min-w-[800px]">
                {/* Day headers */}
                <div className="grid border-b border-gray-100" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                  <div className="border-r border-gray-100 px-3 py-3" />
                  {DAYS.map((d) => (
                    <div key={d} className="px-3 py-3 border-r border-gray-100 last:border-r-0">
                      <p className="text-sm font-semibold text-gray-700">{d}</p>
                    </div>
                  ))}
                </div>

                {/* Grid body */}
                <div className="relative" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                  {/* Hour rows */}
                  <div className="absolute inset-0 grid" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                    <div className="border-r border-gray-100">
                      {HOURS.map((h) => (
                        <div key={h} className="border-b border-gray-50 px-2 flex items-start pt-1" style={{ height: `${CELL_HEIGHT}px` }}>
                          <span className="text-xs text-gray-400">{h}</span>
                        </div>
                      ))}
                    </div>
                    {DAYS.map((d) => (
                      <div key={d} className="border-r border-gray-100 last:border-r-0">
                        {HOURS.map((h) => (
                          <div key={h} className="border-b border-gray-50" style={{ height: `${CELL_HEIGHT}px` }} />
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* Course blocks */}
                  <div className="relative" style={{ height: `${HOURS.length * CELL_HEIGHT}px` }}>
                    {schedule.map((s) => {
                      const dayIndex = DAYS.indexOf(s.day);
                      if (dayIndex < 0) return null;
                      const startMin = timeToMinutes(s.start_time) - 8 * 60;
                      const endMin   = timeToMinutes(s.end_time)   - 8 * 60;
                      const top  = (startMin / 60) * CELL_HEIGHT;
                      const height = ((endMin - startMin) / 60) * CELL_HEIGHT - 4;
                      const color = getCourseColor(s.course_code);

                      return (
                        <div
                          key={s.id}
                          className={`absolute rounded-lg px-2 py-1 text-xs ${color.bg} ${color.border} border-l-4 overflow-hidden`}
                          style={{
                            top: `${top}px`,
                            height: `${height}px`,
                            left: `calc(80px + ${dayIndex} * (calc(100% - 80px) / 5) + 2px)`,
                            width: `calc((100% - 80px) / 5 - 4px)`,
                          }}
                        >
                          <p className={`font-bold ${color.text} truncate`}>{s.course_code}</p>
                          <p className="text-gray-600 truncate">{s.course_name}</p>
                          <p className="text-gray-500 truncate">{s.start_time}–{s.end_time}</p>
                          <p className="text-gray-500 truncate">Room {s.room}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SchedulePage;
