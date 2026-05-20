import React, { useState, useEffect } from 'react';
import { getCourses, createCourse, updateCourse, deleteCourse, getDepartments } from '../../api/admin';
import Modal from '../../components/ui/Modal';
import { FiPlus, FiEdit2, FiTrash2, FiSearch } from 'react-icons/fi';

const EMPTY = { code: '', name: '', description: '', credits: 3, department_id: '', semester_offered: 'Both' };

const CoursesAdminPage = () => {
  const [courses, setCourses]       = useState([]);
  const [departments, setDepts]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [modal, setModal]           = useState(false);
  const [editing, setEditing]       = useState(null); // null = create
  const [form, setForm]             = useState(EMPTY);
  const [saving, setSaving]         = useState(false);
  const [deleteId, setDeleteId]     = useState(null);

  const load = async () => {
    const [c, d] = await Promise.all([getCourses(), getDepartments()]);
    setCourses(c); setDepts(d);
  };
  useEffect(() => { load().finally(() => setLoading(false)); }, []);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModal(true); };
  const openEdit   = (c) => { setEditing(c); setForm({ code: c.code, name: c.name, description: c.description || '', credits: c.credits, department_id: c.department_id, semester_offered: c.semester_offered || 'Both' }); setModal(true); };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form, credits: Number(form.credits), department_id: Number(form.department_id) };
      if (editing) {
        const updated = await updateCourse(editing.id, payload);
        setCourses((prev) => prev.map((c) => (c.id === editing.id ? { ...c, ...updated } : c)));
      } else {
        const created = await createCourse(payload);
        setCourses((prev) => [...prev, created]);
      }
      setModal(false);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    await deleteCourse(deleteId);
    setCourses((prev) => prev.filter((c) => c.id !== deleteId));
    setDeleteId(null);
  };

  const filtered = courses.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="px-6 py-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Courses</h1>
          <p className="text-sm text-gray-500 mt-0.5">{courses.length} courses in catalog</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition">
          <FiPlus className="w-4 h-4" /> Add Course
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2 mb-4 max-w-sm">
        <FiSearch className="w-4 h-4 text-gray-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses…" className="text-sm bg-transparent focus:outline-none w-full" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                <th className="px-4 py-3 font-semibold text-gray-600">Code</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Name</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Credits</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Department</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Semester</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Prerequisites</th>
                <th className="px-4 py-3 font-semibold text-gray-600">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3 font-mono font-semibold text-primary-600">{c.code}</td>
                  <td className="px-4 py-3 font-medium text-gray-800">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600">{c.credits}</td>
                  <td className="px-4 py-3 text-gray-600">{c.department_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{c.semester_offered || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.prerequisites?.length || 0}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button onClick={() => openEdit(c)} className="text-gray-400 hover:text-primary-600 transition"><FiEdit2 className="w-4 h-4" /></button>
                      <button onClick={() => setDeleteId(c.id)} className="text-gray-400 hover:text-red-500 transition"><FiTrash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-400">No courses found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Course' : 'Add Course'}>
        <div className="space-y-4">
          {[
            { label: 'Course Code', key: 'code',        type: 'text',   placeholder: 'CCE301' },
            { label: 'Course Name', key: 'name',        type: 'text',   placeholder: 'Digital Signal Processing' },
            { label: 'Credits',     key: 'credits',     type: 'number', placeholder: '3' },
          ].map(({ label, key, type, placeholder }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <input
                type={type}
                value={form[key]}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                placeholder={placeholder}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          ))}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
            <select
              value={form.department_id}
              onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              <option value="">Select department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Semester Offered</label>
            <select
              value={form.semester_offered}
              onChange={(e) => setForm((f) => ({ ...f, semester_offered: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {['Fall', 'Spring', 'Both'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={() => setModal(false)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50 transition">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Course'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Course">
        <p className="text-sm text-gray-600 mb-4">Are you sure you want to delete this course? This cannot be undone.</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
          <button onClick={handleDelete} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600">Delete</button>
        </div>
      </Modal>
    </div>
  );
};

export default CoursesAdminPage;
