import React, { useState } from 'react';
import { ingestFile, deleteDocument } from '../../api/admin';
import { FiUpload, FiFile, FiTrash2, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

const KNOWLEDGE_BASE_DOCS = [
  { source: 'university_overview.md',       desc: 'University history, mission, campuses, working hours, contact directory' },
  { source: 'academic_calendar.md',         desc: 'Semester dates, holidays, registration and exam periods' },
  { source: 'admissions.md',                desc: 'Admission requirements, enrollment process, required documents' },
  { source: 'registration_procedures.md',   desc: 'Add/drop, withdrawal, transfer, re-enrollment steps' },
  { source: 'grading_policy.md',            desc: 'Grading scale, GPA calculation, probation rules, repeat policy' },
  { source: 'attendance_policy.md',         desc: 'Attendance rules and consequences' },
  { source: 'tuition_and_fees.md',          desc: 'Fee structure per faculty, payment methods, deadlines, late fees' },
  { source: 'scholarships.md',              desc: 'Scholarship types, eligibility, application process' },
  { source: 'student_services.md',          desc: 'Library, IT, ID card, transcript, health services' },
  { source: 'campus_directory.md',          desc: 'Buildings, floors, office locations, directions' },
  { source: 'cce_degree_plan.md',           desc: 'CCE required courses, electives, credit breakdown, study plan' },
  { source: 'cce_courses.md',              desc: 'Individual course descriptions for all CCE offerings' },
  { source: 'cce_faculty.md',              desc: 'Faculty members, specializations, office hours' },
  { source: 'faq_general.md',              desc: 'Common questions about university life and procedures' },
  { source: 'faq_administrative.md',       desc: 'Step-by-step guides for administrative tasks' },
];

const DocumentsAdminPage = () => {
  const [uploading, setUploading]   = useState(false);
  const [result, setResult]         = useState(null); // { success, message }
  const [dragOver, setDragOver]     = useState(false);
  const [ingested, setIngested]     = useState(new Set()); // track which docs were ingested this session
  const [deleting, setDeleting]     = useState(null);

  const handleFiles = async (files) => {
    const file = files[0];
    if (!file) return;
    setUploading(true);
    setResult(null);
    try {
      const data = await ingestFile(file, file.name);
      setResult({ success: true, message: `✓ "${data.source}" ingested — ${data.chunks_created} chunks created.` });
      setIngested((prev) => new Set([...prev, file.name]));
    } catch (err) {
      setResult({ success: false, message: err.response?.data?.detail || 'Upload failed. Please try again.' });
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleInputChange = (e) => { if (e.target.files?.length) handleFiles(e.target.files); };

  const handleDelete = async (source) => {
    setDeleting(source);
    try {
      await deleteDocument(source);
      setIngested((prev) => { const n = new Set(prev); n.delete(source); return n; });
      setResult({ success: true, message: `Deleted all chunks for "${source}".` });
    } catch (err) {
      setResult({ success: false, message: `Failed to delete "${source}".` });
    } finally { setDeleting(null); }
  };

  return (
    <div className="px-6 py-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Knowledge Base Documents</h1>
        <p className="text-sm text-gray-500 mt-0.5">Upload markdown or PDF files to feed the AI RAG pipeline</p>
      </div>

      {/* Upload zone */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        className={`relative border-2 border-dashed rounded-2xl p-10 text-center transition mb-6 ${
          dragOver ? 'border-orange-400 bg-orange-50' : 'border-gray-200 hover:border-orange-300 bg-white'
        }`}
      >
        <input
          type="file"
          accept=".md,.txt,.pdf"
          onChange={handleInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={uploading}
        />
        <FiUpload className={`w-10 h-10 mx-auto mb-3 ${dragOver ? 'text-orange-400' : 'text-gray-300'}`} />
        <p className="text-sm font-medium text-gray-700">
          {uploading ? 'Uploading and ingesting…' : 'Drop a file here, or click to browse'}
        </p>
        <p className="text-xs text-gray-400 mt-1">Accepts .md, .txt, .pdf — file will be chunked and embedded automatically</p>

        {uploading && (
          <div className="mt-4 flex justify-center">
            <div className="animate-spin w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full" />
          </div>
        )}
      </div>

      {/* Result banner */}
      {result && (
        <div className={`flex items-start gap-3 px-4 py-3 rounded-lg mb-6 text-sm ${
          result.success ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {result.success ? <FiCheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <FiAlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
          {result.message}
        </div>
      )}

      {/* Knowledge base doc list */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
          <p className="text-sm font-semibold text-gray-700">Expected Knowledge Base Files</p>
          <p className="text-xs text-gray-400 mt-0.5">Upload each file to populate the RAG knowledge base</p>
        </div>
        <div className="divide-y divide-gray-50">
          {KNOWLEDGE_BASE_DOCS.map(({ source, desc }) => {
            const done = ingested.has(source);
            return (
              <div key={source} className={`flex items-center gap-3 px-5 py-3 ${done ? 'bg-green-50/40' : ''}`}>
                <FiFile className={`w-4 h-4 flex-shrink-0 ${done ? 'text-green-500' : 'text-gray-300'}`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-mono ${done ? 'text-green-700' : 'text-gray-700'}`}>{source}</p>
                  <p className="text-xs text-gray-400 truncate">{desc}</p>
                </div>
                {done ? (
                  <button
                    onClick={() => handleDelete(source)}
                    disabled={deleting === source}
                    className="text-xs text-red-400 hover:text-red-600 flex items-center gap-1 flex-shrink-0"
                  >
                    {deleting === source ? '…' : <><FiTrash2 className="w-3 h-3" /> Remove</>}
                  </button>
                ) : (
                  <span className="text-xs text-gray-300 flex-shrink-0">Not uploaded</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DocumentsAdminPage;
