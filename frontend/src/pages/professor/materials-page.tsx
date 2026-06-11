import { useState, useRef } from 'react'
import {
  useProfessorMaterials,
  useUploadMaterial,
  useDeleteMaterial,
} from '@/hooks/queries/use_materials_queries'
import { useProfessorCourses } from '@/hooks/queries/use-professor-queries'
import { openMaterial } from '@/api/materials'
import type { CourseMaterial } from '@/types'
import {
  FileText, Plus, Trash2, Eye, X, Upload, Loader2, AlertCircle,
  BookOpen, Files, HardDrive,
} from 'lucide-react'

// Shared editorial palette
const C = {
  bgPage: 'var(--iul-bg-page)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  gold: 'var(--iul-gold)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
  danger: '#c0392b',
  dangerSoft: '#fde8e5',
  pdfRed: '#a04a3b',
  pdfRedSoft: 'rgba(160, 74, 59, 0.12)',
} as const

type Accent = { color: string; bg: string; tint: string; gradFrom: string; gradTo: string }
const ACCENTS: Accent[] = [
  { color: '#34516e', bg: 'rgba(52, 81, 110, 0.12)',  tint: 'rgba(52, 81, 110, 0.05)',  gradFrom: '#34516e', gradTo: '#4a6987' },
  { color: '#a78462', bg: 'rgba(167, 132, 98, 0.16)', tint: 'rgba(167, 132, 98, 0.06)', gradFrom: '#a78462', gradTo: '#c19f7d' },
  { color: '#778769', bg: 'rgba(119, 135, 105, 0.15)',tint: 'rgba(119, 135, 105, 0.05)',gradFrom: '#778769', gradTo: '#94a585' },
  { color: '#9a6450', bg: 'rgba(154, 100, 80, 0.14)', tint: 'rgba(154, 100, 80, 0.05)', gradFrom: '#9a6450', gradTo: '#b78568' },
]
function accentFor(code: string | null): Accent {
  const safe = code ?? '—'
  const n = safe.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return ACCENTS[n % ACCENTS.length] ?? ACCENTS[0]!
}

const MAX_BYTES = 20 * 1024 * 1024

function fmtSize(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}
function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}
function apiErrorMessage(err: unknown): string {
  const e = err as { response?: { data?: { detail?: unknown } }, message?: string }
  const d = e.response?.data?.detail
  if (typeof d === 'string') return d
  return e.message ?? 'Something went wrong.'
}

export default function ProfessorMaterialsPage() {
  const { data: materials = [], isLoading } = useProfessorMaterials()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<CourseMaterial | null>(null)

  // Group materials by course for display
  const byCourse = new Map<number, { code: string | null; name: string | null; list: CourseMaterial[] }>()
  for (const m of materials) {
    if (!byCourse.has(m.course_id)) {
      byCourse.set(m.course_id, { code: m.course_code, name: m.course_name, list: [] })
    }
    byCourse.get(m.course_id)!.list.push(m)
  }

  const totalBytes = materials.reduce((sum, m) => sum + m.size_bytes, 0)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
              Resources · Course library
            </p>
            <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
              Course Materials
            </h1>
            <p className="text-sm" style={{ color: C.textBody }}>
              Upload PDFs for your courses. Enrolled students see them automatically.
            </p>
          </div>
          <button
            onClick={() => setUploadOpen(true)}
            className="h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 text-white transition-all hover:shadow-md flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          >
            <Plus className="size-4" /> Upload material
          </button>
        </header>

        {/* Stat pills */}
        {materials.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <StatPill icon={Files} label={`${materials.length} ${materials.length === 1 ? 'file' : 'files'}`} />
            <StatPill icon={BookOpen} label={`${byCourse.size} ${byCourse.size === 1 ? 'course' : 'courses'}`} />
            <StatPill icon={HardDrive} label={fmtSize(totalBytes)} tone="muted" />
          </div>
        )}

        {/* List */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
            ))}
          </div>
        ) : materials.length === 0 ? (
          <div
            className="py-16 text-center rounded-2xl"
            style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}
          >
            <div
              className="size-12 rounded-xl mx-auto mb-3 flex items-center justify-center"
              style={{ backgroundColor: C.pdfRedSoft, color: C.pdfRed }}
            >
              <FileText className="size-6" />
            </div>
            <p className="text-sm font-semibold mb-1" style={{ color: C.navyDark }}>
              No materials uploaded yet
            </p>
            <p className="text-xs mb-5" style={{ color: C.textMuted }}>
              Share lecture notes, problem sets, or readings with your students.
            </p>
            <button
              onClick={() => setUploadOpen(true)}
              className="h-10 px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 text-white transition-all hover:shadow-md"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              <Upload className="size-4" /> Upload your first PDF
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {[...byCourse.entries()].map(([cid, group]) => (
              <CourseGroup
                key={cid}
                code={group.code}
                name={group.name}
                list={group.list}
                onView={(m) => void openMaterial(m.id)}
                onDelete={(m) => setConfirmDelete(m)}
              />
            ))}
          </div>
        )}
      </div>

      {uploadOpen && <UploadDialog onClose={() => setUploadOpen(false)} />}
      {confirmDelete && (
        <ConfirmDeleteDialog material={confirmDelete} onClose={() => setConfirmDelete(null)} />
      )}
    </div>
  )
}

// ── Stat pill ───────────────────────────────────────────────────────────────

function StatPill({
  icon: Icon, label, tone = 'normal',
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  tone?: 'normal' | 'muted'
}) {
  const bg = tone === 'muted' ? C.bgCardSoft : C.bgCard
  const fg = tone === 'muted' ? C.textMuted : C.navyDark
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: bg, color: fg, border: `1px solid ${C.border}` }}
    >
      <Icon className="size-3.5" style={{ color: C.gold }} />
      {label}
    </span>
  )
}

// ── Course group ────────────────────────────────────────────────────────────

function CourseGroup({
  code, name, list, onView, onDelete,
}: {
  code: string | null
  name: string | null
  list: CourseMaterial[]
  onView: (m: CourseMaterial) => void
  onDelete: (m: CourseMaterial) => void
}) {
  const accent = accentFor(code)
  return (
    <section
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)' }}
    >
      {/* Top accent bar */}
      <div
        aria-hidden
        className="h-1"
        style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }}
      />

      {/* Course header */}
      <div className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
        <span className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: accent.color }}>
          {code ?? '—'}
        </span>
        <span className="font-serif text-sm" style={{ color: C.navyDark }}>{name ?? 'Untitled course'}</span>
        <span className="ml-auto text-[11px]" style={{ color: C.textMuted }}>
          {list.length} {list.length === 1 ? 'file' : 'files'}
        </span>
      </div>

      {/* Material rows */}
      <ul>
        {list.map((m, i) => (
          <MaterialRow
            key={m.id}
            m={m}
            isLast={i === list.length - 1}
            onView={() => onView(m)}
            onDelete={() => onDelete(m)}
          />
        ))}
      </ul>
    </section>
  )
}

// ── Material row ────────────────────────────────────────────────────────────

function MaterialRow({
  m, isLast, onView, onDelete,
}: {
  m: CourseMaterial
  isLast: boolean
  onView: () => void
  onDelete: () => void
}) {
  return (
    <li
      className="group px-5 py-4 flex items-start gap-4 transition-colors hover:bg-black/[0.015]"
      style={{ borderBottom: isLast ? 'none' : `1px solid ${C.borderSoft}` }}
    >
      {/* PDF icon tile */}
      <div
        className="size-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
        style={{
          background: `linear-gradient(135deg, ${C.pdfRed}, #c26554)`,
          color: '#ffffff',
          boxShadow: `0 6px 14px -4px ${C.pdfRedSoft}`,
        }}
      >
        <FileText className="size-5" />
      </div>

      {/* Title + meta */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: C.navyDark }}>{m.title}</p>
        {m.description && (
          <p className="text-xs mt-0.5 line-clamp-1" style={{ color: C.textBody }}>{m.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] mt-1.5" style={{ color: C.textMuted }}>
          <span className="font-mono">{m.filename}</span>
          <span>·</span>
          <span>{fmtSize(m.size_bytes)}</span>
          <span>·</span>
          <span>uploaded {fmtDate(m.uploaded_at)}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={onView}
          className="h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-white transition-all hover:shadow-md"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          title="Open PDF in new tab"
        >
          <Eye className="size-3.5" /> View
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Delete material"
          className="size-9 rounded-lg inline-flex items-center justify-center transition-colors hover:bg-red-50"
          style={{ color: C.danger, border: `1px solid ${C.borderSoft}` }}
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </li>
  )
}

// ── Upload dialog ───────────────────────────────────────────────────────────

function UploadDialog({ onClose }: { onClose: () => void }) {
  const { data: courses = [] } = useProfessorCourses()
  const upload = useUploadMaterial()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [courseId, setCourseId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleFile = (f: File | null) => {
    setError(null)
    if (!f) { setFile(null); return }
    if (!f.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are allowed.'); return
    }
    if (f.size > MAX_BYTES) {
      setError(`File too large (max ${MAX_BYTES / 1024 / 1024} MB).`); return
    }
    setFile(f)
    if (!title) setTitle(f.name.replace(/\.pdf$/i, ''))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!courseId || !file || !title.trim()) return
    setError(null)
    try {
      await upload.mutateAsync({
        courseId: Number(courseId),
        file,
        title: title.trim(),
        description: description.trim() || null,
      })
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err))
    }
  }

  const submitDisabled = !courseId || !file || !title.trim() || upload.isPending

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
          <div>
            <h2 className="font-serif text-lg" style={{ color: C.navyDark }}>Upload material</h2>
            <p className="text-xs mt-0.5" style={{ color: C.textMuted }}>Share a PDF with the students of one of your courses.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-black/[0.04]"><X className="size-4" /></button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Course */}
          <Field label="Course">
            <select
              required
              value={courseId}
              onChange={(e) => setCourseId(Number(e.target.value) || '')}
              className="w-full h-10 px-3 rounded-lg border text-sm bg-white"
              style={{ borderColor: C.border }}
            >
              <option value="">Select course…</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
          </Field>

          {/* File drop zone */}
          <Field label="PDF file">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                const f = e.dataTransfer.files?.[0] ?? null
                handleFile(f)
              }}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl px-4 py-5 text-center cursor-pointer transition-all"
              style={{
                backgroundColor: dragOver ? C.pdfRedSoft : C.bgCardSoft,
                border: `1px dashed ${dragOver ? C.pdfRed : C.border}`,
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              {file ? (
                <div className="flex items-center gap-3 text-left">
                  <div
                    className="size-9 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: `linear-gradient(135deg, ${C.pdfRed}, #c26554)`, color: '#ffffff' }}
                  >
                    <FileText className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: C.navyDark }}>{file.name}</p>
                    <p className="text-[11px]" style={{ color: C.textMuted }}>{fmtSize(file.size)} · click or drop to replace</p>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="size-5 mx-auto mb-1.5" style={{ color: C.navySoft }} />
                  <p className="text-sm font-semibold" style={{ color: C.navyDark }}>
                    Drop a PDF here or click to browse
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>Max {MAX_BYTES / 1024 / 1024} MB · PDF only</p>
                </>
              )}
            </div>
          </Field>

          {/* Title */}
          <Field label="Title">
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lecture 5 — Final Project Guidelines"
              className="w-full h-10 px-3 rounded-lg border text-sm"
              style={{ borderColor: C.border }}
            />
          </Field>

          {/* Description */}
          <Field label="Description (optional)">
            <textarea
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief notes about this material…"
              rows={3}
              className="w-full px-3 py-2 rounded-lg border text-sm resize-none"
              style={{ borderColor: C.border }}
            />
          </Field>

          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg text-xs" style={{ backgroundColor: C.dangerSoft, color: C.danger, border: '1px solid rgba(192,57,43,0.2)' }}>
              <AlertCircle className="size-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-3" style={{ borderTop: `1px solid ${C.borderSoft}`, backgroundColor: C.bgCardSoft }}>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-10 rounded-lg text-sm font-semibold border bg-white transition-colors hover:bg-black/[0.03]"
            style={{ borderColor: C.border, color: C.textBody }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitDisabled}
            className="flex-1 h-10 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 text-white transition-all hover:shadow-md disabled:opacity-60"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          >
            {upload.isPending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Confirm delete dialog ───────────────────────────────────────────────────

function ConfirmDeleteDialog({ material, onClose }: { material: CourseMaterial; onClose: () => void }) {
  const del = useDeleteMaterial()
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async () => {
    setError(null)
    try {
      await del.mutateAsync(material.id)
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err))
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-5">
          <div className="flex items-start gap-3 mb-3">
            <div
              className="size-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: C.dangerSoft, color: C.danger }}
            >
              <Trash2 className="size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-lg" style={{ color: C.navyDark }}>Delete material?</h3>
              <p className="text-xs mt-0.5 truncate" style={{ color: C.textMuted }}>"{material.title}"</p>
            </div>
          </div>
          <p className="text-xs mb-3" style={{ color: C.textBody }}>
            Students will no longer be able to view or download this file. This can't be undone.
          </p>
          {error && (
            <div className="flex items-start gap-2 p-2.5 mb-3 rounded-lg text-xs" style={{ backgroundColor: C.dangerSoft, color: C.danger, border: '1px solid rgba(192,57,43,0.2)' }}>
              <AlertCircle className="size-4 flex-shrink-0 mt-0.5" /><span>{error}</span>
            </div>
          )}
        </div>
        <div className="flex gap-2 px-5 py-3" style={{ borderTop: `1px solid ${C.borderSoft}`, backgroundColor: C.bgCardSoft }}>
          <button
            onClick={onClose}
            className="flex-1 h-10 rounded-lg text-sm font-semibold border bg-white"
            style={{ borderColor: C.border, color: C.textBody }}
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={del.isPending}
            className="flex-1 h-10 rounded-lg text-sm font-semibold text-white disabled:opacity-50 inline-flex items-center justify-center gap-2"
            style={{ backgroundColor: C.danger }}
          >
            {del.isPending && <Loader2 className="size-3.5 animate-spin" />}
            {del.isPending ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Field helper ────────────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[10px] tracking-[0.22em] uppercase font-semibold block mb-1.5" style={{ color: C.gold }}>
        {label}
      </label>
      {children}
    </div>
  )
}
