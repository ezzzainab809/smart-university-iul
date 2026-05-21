import React, { useState, useEffect } from 'react';
import { getSchedules, createSchedule, updateSchedule, deleteSchedule, getCourses } from '../../api/admin';
import Modal from '../../components/ui/Modal';
import { FiPlus, FiEdit2, FiTrash2 } from 'react-icons/fi';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EMPTY = { course_id: '', semester: 'Spring 2026', instructor_name: '', day_of_week: 'Monday', start_time: '08:00', end_time: '09:30', room: '', building: '' };

const SchedulesAdminPage = () => {
  const [schedules, setSchedules] = useState([]);
  const [courses, setCourses]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [modal, setModal]         = useState(false);
  const [editing, setEditing]     = useState(null);
  const [form, setForm]           = useState(EMPTY);
  const [saving, setSaving]       = useState(false);
  const [deleteId, setDeleteId]   = useState(null);

  const load = async () => {
    const [s, c] = await Promise.all([getSchedules(), getCourses()]);
    setSchedules(s); setCourses(c);
  };
  useEffect(() => { load().finally(() => setLoading(false)); }, []);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModal(true); };
  const openEdit   = (s) => { setEditing(s); setForm({ course_id: s.course_id, semester: s.semester, instructor_name: s.instructor_name || '', day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time, room: s.room || '', building: s.building || '' }); setModal(true); };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form, course_id: Number(form.course_id) };
      if (editing) {
        const u = await updateSchedule(editing.id, payload);
        setSchedules((prev) => prev.map((s) => (s.id === editing.id ? { ...s, ...u } : s)));
      } else {
        const c = await createSchedule(payload);
        setSchedules((prev) => [...prev, c]);
      }
      setModal(false);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    await deleteSchedule(deleteId);
    setSchedules((prev) => prev.filter((s) => s.id !== deleteId));
    setDeleteId(null);
  };

  const f = (key) => ({ value: form[key], onChange: (e) => setForm((prev) => ({ ...prev, [key]: e.target.value })) });
  const inputClass = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400';

  return (
    <div className="px-6 py-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Schedules</h1>
          <p className="text-sm text-gray-500 mt-0.5">{schedules.length} schedule entries</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition">
          <FiPlus className="w-4 h-4" /> Add Schedule
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['Course', 'Semester', 'Day', 'Time', 'Room', 'Instructor', ''].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {schedules.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-primary-600 font-mono">{s.course_code}</p>
                    <p className="text-xs text-gray-500">{s.course_name}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{s.semester}</td>
                  <td className="px-4 py-3 text-gray-600">{s.day_of_week}</td>
                  <td className="px-4 py-3 text-gray-600">{s.start_time} – {s.end_time}</td>
                  <td className="px-4 py-3 text-gray-600">{s.room || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{s.instructor_name || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => openEdit(s)} className="text-gray-400 hover:text-primary-600 transition"><FiEdit2 className="w-4 h-4" /></button>
                      <button onClick={() => setDeleteId(s.id)} className="text-gray-400 hover:text-red-500 transition"><FiTrash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {schedules.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-400">No schedules yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Schedule' : 'Add Schedule'}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Course</label>
            <select {...f('course_id')} className={inputClass}>
              <option value="">Select course</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
            <input {...f('semester')} className={inputClass} placeholder="Spring 2026" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Day of Week</label>
            <select {...f('day_of_week')} className={inputClass}>
              {DAYS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
              <input type="time" {...f('start_time')} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
              <input type="time" {...f('end_time')} className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Room</label>
              <input {...f('room')} className={inputClass} placeholder="301" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Building</label>
              <input {...f('building')} className={inputClass} placeholder="Engineering Building" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Instructor</label>
            <input {...f('instructor_name')} className={inputClass} placeholder="Dr. Ahmad Khalil" />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModal(false)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Schedule">
        <p className="text-sm text-gray-600 mb-4">Delete this schedule entry?</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm">Cancel</button>
          <button onClick={handleDelete} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium">Delete</button>
        </div>
      </Modal>
    </div>
  );
};

export default SchedulesAdminPage;
