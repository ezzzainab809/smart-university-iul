import { useState, useRef } from 'react'
import {
  useIngestFile, useDocuments, useDeleteDocument,
  useDepartments, useFaculties,
} from '@/hooks/queries/use-admin-queries'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Upload, FileText, CheckCircle, AlertCircle, X, Database, Clock, Layers } from 'lucide-react'
import { KNOWLEDGE_BASE_FILES } from '@/data/mock-data'
import type { AnnouncementRole } from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const SAND = 'var(--iul-sand)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const ROLE_OPTIONS: { value: AnnouncementRole; label: string }[] = [
  { value: 'student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'department_head', label: 'Department Heads' },
  { value: 'dean', label: 'Deans' },
]

const YEAR_OPTIONS = [1, 2, 3, 4, 5, 6, 7]


interface UploadResult {
  name: string
  chunks: number
  status: 'success' | 'error'
}

export default function DocumentsAdminPage() {
  const ingestMut = useIngestFile()
  const { data: ingestedDocs = [] } = useDocuments()
  const deleteMut = useDeleteDocument()
  const ingestedNames = new Set(ingestedDocs.map((d) => d.source))
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [results, setResults] = useState<UploadResult[]>([])
  const [uploading, setUploading] = useState(false)
    const { data: departments = [] } = useDepartments()
  const { data: faculties = [] } = useFaculties()

  // Targeting applied to every file in the batch. Empty / null = world-readable.
  const [targetRoles, setTargetRoles] = useState<AnnouncementRole[]>([])
  const [facultyId, setFacultyId] = useState<number | null>(null)
  const [departmentId, setDepartmentId] = useState<number | null>(null)
  const [targetYear, setTargetYear] = useState<number | null>(null)

  const toggleRole = (role: AnnouncementRole) => {
    setTargetRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    )
  }

  const availableDepartments = facultyId == null
    ? departments
    : departments.filter((d) => d.faculty_id === facultyId)


    const handleFiles = async (files: FileList | File[]) => {
    setUploading(true)
    for (const file of Array.from(files)) {
      try {
        const res = await ingestMut.mutateAsync({
          file,
          target_roles: targetRoles,
          faculty_id: facultyId,
          department_id: departmentId,
          target_year: targetYear,
        })
        setResults((prev) => [...prev, { name: file.name, chunks: res.chunks_created, status: 'success' }])
      } catch {
        setResults((prev) => [...prev, { name: file.name, chunks: 0, status: 'error' }])
      }
    }
    setUploading(false)
  }


  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Knowledge Base
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            <span className="italic" style={{ color: GOLD }}>Documents</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Upload files to the RAG knowledge base</p>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: Database, label: 'Files Indexed', value: ingestedDocs.length, accent: GREEN },
            { icon: Clock, label: 'Pending', value: KNOWLEDGE_BASE_FILES.filter((f) => !ingestedNames.has(f)).length, accent: GOLD },
            { icon: Layers, label: 'Total Chunks', value: ingestedDocs.reduce((s, d) => s + (d.chunks ?? 0), 0), accent: NAVY_SOFT },
          ].map(({ icon: Icon, label, value, accent }) => (
            <div key={label} className="relative rounded-2xl p-4 overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
              <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(accent, 16), color: accent }}>
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-serif leading-none" style={{ color: NAVY_DARK }}>{value}</p>
                  <p className="text-[10px] tracking-[0.16em] uppercase font-semibold mt-1 truncate" style={{ color: TEXT_MUTED }}>{label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Upload zone */}
        <div className="relative rounded-2xl overflow-hidden mb-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
          <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          <div className="p-6">
            {/* Audience controls — applied to every file in this upload batch */}
            <div className="mb-5 rounded-xl p-4 space-y-3" style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
              <div>
                <p className="text-sm font-semibold">Audience</p>
                <p className="text-xs text-muted-foreground">
                  Leave all fields empty to make these documents readable by everyone.
                </p>
              </div>

              <div>
                <label className="text-sm font-medium">Visible to roles</label>
                <div className="flex flex-wrap gap-3 mt-1">
                  {ROLE_OPTIONS.map((opt) => (
                    <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={targetRoles.includes(opt.value)}
                        onChange={() => toggleRole(opt.value)}
                        className="size-4"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">None ticked = all roles.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Faculty</label>
                  <select
                    value={facultyId ?? ''}
                    onChange={(e) => {
                      const v = e.target.value ? Number(e.target.value) : null
                      setFacultyId(v)
                      // Clear department if it no longer matches the chosen faculty.
                      if (v != null && departmentId != null) {
                        const dept = departments.find((d) => d.id === departmentId)
                        if (!dept || dept.faculty_id !== v) setDepartmentId(null)
                      }
                    }}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">All faculties</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Department</label>
                  <select
                    value={departmentId ?? ''}
                    onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">All departments</option>
                    {availableDepartments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Year of study (students only)</label>
                <select
                  value={targetYear ?? ''}
                  onChange={(e) => setTargetYear(e.target.value ? Number(e.target.value) : null)}
                  className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                >
                  <option value="">Any year</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>

            </div>

            <div
              className="rounded-xl p-8 text-center transition-colors"
              style={{
                border: `2px dashed ${dragActive ? GOLD : BORDER}`,
                backgroundColor: dragActive ? tint(GOLD, 8) : 'transparent',
              }}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <div className="size-14 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
                <Upload className="size-7" style={{ color: SAND }} />
              </div>
              <p className="text-sm font-semibold mb-1" style={{ color: NAVY_DARK }}>
                Drag &amp; drop files here, or click to browse
              </p>
              <p className="text-xs mb-4" style={{ color: TEXT_MUTED }}>
                Supports PDF, DOCX, TXT, CSV files
              </p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
              >
                {uploading ? 'Uploading…' : 'Choose Files'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.csv"
                className="hidden"
                onChange={(e) => { if (e.target.files?.length) void handleFiles(e.target.files) }}
              />
            </div>
          </div>
        </div>

        {/* Upload results */}
        {results.length > 0 && (
          <div className="rounded-2xl overflow-hidden mb-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
            <div className="px-5 py-3 flex items-center justify-between" style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
              <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: GOLD }}>Upload Results</p>
              <button onClick={() => setResults([])} className="size-7 rounded-md inline-flex items-center justify-center" style={{ color: TEXT_MUTED }}><X className="size-3.5" /></button>
            </div>
            <div className="p-4 space-y-2">
              {results.map((r, i) => (
                <Alert key={i} variant={r.status === 'error' ? 'destructive' : 'default'}>
                  {r.status === 'success' ? <CheckCircle className="size-4" /> : <AlertCircle className="size-4" />}
                  <AlertDescription>
                    <span className="font-medium">{r.name}</span>
                    {r.status === 'success' ? ` — ${r.chunks} chunks created` : ' — Upload failed'}
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          </div>
        )}

        {/* Knowledge base files */}
        <div className="rounded-2xl overflow-hidden relative" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
          <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
            <Database className="size-4" style={{ color: GOLD }} />
            <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: GOLD }}>Knowledge Base Files</p>
          </div>
          <div>
            {KNOWLEDGE_BASE_FILES.map((f, idx) => {
              const uploaded = ingestedNames.has(f)
              const doc = ingestedDocs.find((d) => d.source === f)
              return (
                <div key={f} className="flex items-center gap-3 px-5 py-3" style={idx < KNOWLEDGE_BASE_FILES.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}>
                  <div className="size-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: uploaded ? tint(GREEN, 14) : CARD_SOFT, color: uploaded ? GREEN : NAVY_SOFT }}>
                    <FileText className="size-4" />
                  </div>
                  <span className="flex-1 text-sm truncate" style={{ color: NAVY_DARK }}>{f}</span>
                  {uploaded && doc && <span className="text-xs hidden sm:inline" style={{ color: TEXT_MUTED }}>{doc.chunks} chunks</span>}
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={uploaded ? { color: GREEN, backgroundColor: tint(GREEN, 16) } : { color: TEXT_MUTED, backgroundColor: CARD_SOFT }}>
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: uploaded ? GREEN : TEXT_MUTED }} />
                    {uploaded ? 'Uploaded' : 'Pending'}
                  </span>
                  {uploaded && (
                    <button onClick={() => deleteMut.mutate(f)} title="Delete from knowledge base" disabled={deleteMut.isPending} className="size-7 rounded-md inline-flex items-center justify-center hover:bg-red-50" style={{ color: '#c0392b' }}>
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              )
            })}

            {/* Extra uploads not in the expected list */}
            {ingestedDocs
              .filter((d) => !KNOWLEDGE_BASE_FILES.includes(d.source))
              .map((d) => (
                <div key={d.source} className="flex items-center gap-3 px-5 py-3" style={{ borderTop: `1px solid ${BORDER}` }}>
                  <div className="size-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(GREEN, 14), color: GREEN }}>
                    <FileText className="size-4" />
                  </div>
                  <span className="flex-1 text-sm truncate" style={{ color: NAVY_DARK }}>{d.source}</span>
                  <span className="text-xs hidden sm:inline" style={{ color: TEXT_MUTED }}>{d.chunks} chunks</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: GREEN, backgroundColor: tint(GREEN, 16) }}>
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: GREEN }} />
                    Uploaded
                  </span>
                  <button onClick={() => deleteMut.mutate(d.source)} title="Delete from knowledge base" disabled={deleteMut.isPending} className="size-7 rounded-md inline-flex items-center justify-center hover:bg-red-50" style={{ color: '#c0392b' }}>
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}
