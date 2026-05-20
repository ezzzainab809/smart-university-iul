import React, { useState, useEffect } from 'react';
import { getFAQs, createFAQ, updateFAQ, deleteFAQ } from '../../api/admin';
import Modal from '../../components/ui/Modal';
import { FiPlus, FiEdit2, FiTrash2, FiHelpCircle, FiChevronDown } from 'react-icons/fi';

const CATEGORIES = ['academic', 'administrative', 'financial', 'registration', 'student_services', 'general'];

const EMPTY = { question: '', answer: '', category: 'general' };

const FAQsAdminPage = () => {
  const [faqs, setFaqs]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [form, setForm]         = useState(EMPTY);
  const [saving, setSaving]     = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [catFilter, setCatFilter] = useState('all');

  const load = () => getFAQs().then(setFaqs).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModal(true); };
  const openEdit   = (q) => { setEditing(q); setForm({ question: q.question, answer: q.answer, category: q.category }); setModal(true); };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        const u = await updateFAQ(editing.id, form);
        setFaqs((prev) => prev.map((q) => (q.id === editing.id ? { ...q, ...u } : q)));
      } else {
        const c = await createFAQ(form);
        setFaqs((prev) => [...prev, c]);
      }
      setModal(false);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    await deleteFAQ(deleteId);
    setFaqs((prev) => prev.filter((q) => q.id !== deleteId));
    setDeleteId(null);
  };

  const f = (key) => ({ value: form[key], onChange: (e) => setForm((p) => ({ ...p, [key]: e.target.value })) });
  const inputClass = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400';

  const filtered = catFilter === 'all' ? faqs : faqs.filter((q) => q.category === catFilter);

  const cats = ['all', ...new Set(faqs.map((q) => q.category))];

  return (
    <div className="px-6 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">FAQs</h1>
          <p className="text-sm text-gray-500 mt-0.5">{faqs.length} entries</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white text-sm font-medium rounded-lg hover:bg-orange-600 transition">
          <FiPlus className="w-4 h-4" /> Add FAQ
        </button>
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2 mb-5">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCatFilter(c)}
            className={`px-3 py-1 text-xs rounded-full border transition ${
              catFilter === c ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
            }`}
          >
            {c === 'all' ? 'All' : c.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full" /></div>
      ) : (
        <div className="space-y-2">
          {filtered.length === 0 && (
            <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
              <FiHelpCircle className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No FAQs in this category.</p>
            </div>
          )}
          {filtered.map((q) => (
            <div key={q.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div
                className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 transition"
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FiHelpCircle className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <p className="text-sm font-medium text-gray-800 truncate">{q.question}</p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 flex-shrink-0">{q.category.replace('_', ' ')}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                  <button onClick={(e) => { e.stopPropagation(); openEdit(q); }} className="text-gray-400 hover:text-primary-600 transition"><FiEdit2 className="w-3.5 h-3.5" /></button>
                  <button onClick={(e) => { e.stopPropagation(); setDeleteId(q.id); }} className="text-gray-400 hover:text-red-500 transition"><FiTrash2 className="w-3.5 h-3.5" /></button>
                  <FiChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${expanded === q.id ? 'rotate-180' : ''}`} />
                </div>
              </div>
              {expanded === q.id && (
                <div className="px-4 pb-4 border-t border-gray-50">
                  <p className="text-sm text-gray-600 pt-3 leading-relaxed">{q.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit FAQ' : 'Add FAQ'}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Question</label>
            <input {...f('question')} className={inputClass} placeholder="How do I...?" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Answer</label>
            <textarea {...f('answer')} rows={5} className={`${inputClass} resize-none`} placeholder="The answer is…" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select {...f('category')} className={inputClass}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModal(false)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 disabled:opacity-50">
              {saving ? 'Saving…' : editing ? 'Save' : 'Add FAQ'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete FAQ">
        <p className="text-sm text-gray-600 mb-4">Delete this FAQ entry?</p>
        <div className="flex gap-3">
          <button onClick={() => setDeleteId(null)} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm">Cancel</button>
          <button onClick={handleDelete} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium">Delete</button>
        </div>
      </Modal>
    </div>
  );
};

export default FAQsAdminPage;
