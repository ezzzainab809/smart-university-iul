import React, { useState, useEffect } from 'react';
import { getAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement } from '../../api/admin';
import Modal from '../../components/ui/Modal';
import { FiPlus, FiEdit2, FiTrash2, FiBell } from 'react-icons/fi';

const PRIORITY_STYLES = {
  high:   { bg: 'bg-red-100',    text: 'text-red-700'   },
  medium: { bg: 'bg-yellow-100', text: 'text-yellow-700' },
  low:    { bg: 'bg-gray-100',   text: 'text-gray-600'  },
};

const EMPTY = { title: '', content: '', department_id: '', priority: 'medium', expires_at: '' };

const AnnouncementsAdminPage = () => {
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [form, setForm]         = useState(EMPTY);
  const [saving, setSaving]     = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const load = () => getAnnouncements().then(setItems).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModal(true); };
  const openEdit   = (a) => {
    setEditing(a);
    setForm({ title: a.title, content: a.content, department_id: a.department_id || '', priority: a.priority, expires_at: a.expires_at ? a.expires_at.substring(0, 16) : '' });
    setModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form, expires_at: form.expires_at || null, department_id: form.department_id ? Number(form.department_id) : null };
      if (editing) {
        const u = await updateAnnouncement(editing.id, payload);
        setItems((prev) => prev.map((a) => (a.id === editing.id ? { ...a, ...u } : a)));
      } else {
        const c = await createAnnouncement(payload);
        setItems((prev) => [c, ...prev]);
      }
      setModal(false);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    await deleteAnnouncement(deleteId);
    setItems((prev) => prev.filter((a) => a.id !== deleteId));
    setDeleteId(null);
  };

  const toggleActive = async (a) => {
    const u = await updateAnnouncement(a.id, { is_active: !a.is_active });
    setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, ...u } : x)));
  };

  const f = (key) => ({ value: form[key], onChange: (e) => setForm((p) => ({ ...p, [key]: e.target.value })) });
  const inputClass = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400';

  return (
    <div className="px-6 py-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500 mt-0.5">{items.length} announcements</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition">
          <FiPlus className="w-4 h-4" /> New Announcement
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="space-y-3">
          {items.length === 0 && (
            <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
              <FiBell className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No announcements yet.</p>
            </div>
          )}
          {items.map((a) => {
            const ps = PRIORITY_STYLES[a.priority] || PRIORITY_STYLES.low;
            return (
              <div key={a.id} className={`bg-white rounded-xl border shadow-sm p-4 ${a.is_active ? 'border-gray-100' : 'border-gray-50 opacity-60'}`}>
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ps.bg} ${ps.text}`}>{a.priority}</span>
                      {!a.is_active && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">Inactive</span>}
                      {a.expires_at && <span className="text-xs text-gray-400">Expires: {new Date(a.expires_at).toLocaleDateString()}</span>}
                    </div>
                    <p className="text-sm font-semibold text-gray-800">{a.title}</p>
                    <p className="text-sm text-gray-600 mt-1 line-clamp-2">{a.content}</p>
                    <p className="text-xs text-gray-400 mt-1">{new Date(a.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => toggleActive(a)}
                      className={`text-xs px-2 py-1 rounded border transition ${a.is_active ? 'border-gray-200 text-gray-500 hover:bg-gray-50' : 'border-green-200 text-green-600 hover:bg-green-50'}`}
                    >
                      {a.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button onClick={() => openEdit(a)} className="text-gray-400 hover:text-primary-600"><FiEdit2 className="w-4 h-4" /></button>
                    <button onClick={() => setDeleteId(a.id)} className="text-gray-400 hover:text-red-500"><FiTrash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit Announcement' : 'New Announcement'}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input {...f('title')} className={inputClass} placeholder="Announcement title" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
            <textarea {...f('content')} rows={4} className={`${inputClass} resize-none`} placeholder="Announcement content…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
              <select {...f('priority')} className={inputClass}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Expires At</label>
              <input type="datetime-local" {...f('expires_at')} className={inputClass} />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModal(false)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50">
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Publish'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Announcement">
        <p className="text-sm text-gray-600 mb-4">Delete this announcement permanently?</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm">Cancel</button>
          <button onClick={handleDelete} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium">Delete</button>
        </div>
      </Modal>
    </div>
  );
};

export default AnnouncementsAdminPage;
