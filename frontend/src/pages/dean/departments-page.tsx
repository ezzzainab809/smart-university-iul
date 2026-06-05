import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDeanDepartments,useFacultyDepartmentHeads,
  useFacultyProfessors, useCreateDepartment, } from '@/hooks/queries/use_dean_queries'
import {
  Building2, AlertTriangle, ChevronRight, Users, GraduationCap, BookOpen, Award, Plus, X as XIcon, Check,
} from 'lucide-react'

import type { DeanDepartmentSummary } from '@/types'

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
  goldDark: 'var(--iul-gold-dark)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
} as const

type Accent = { color: string; bg: string; tint: string }
const ACCENT_NAVY: Accent = { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)',  tint: 'rgba(58, 85, 114, 0.05)' }
const ACCENT_GOLD: Accent = { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.06)' }
const ACCENT_SAGE: Accent = { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.05)' }
const ACCENT_CLAY: Accent = { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)',  tint: 'rgba(176, 104, 72, 0.05)' }

function gpaAccent(gpa: number): Accent {
  if (gpa >= 3.3) return ACCENT_SAGE
  if (gpa >= 2.0) return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function DeanDepartmentsPage() {
  const { data: departments = [], isLoading } = useDeanDepartments()
  const [createOpen, setCreateOpen] = useState(false)

  // Faculty-wide aggregates
  const totals = departments.reduce(
    (acc, d) => {
      acc.profs += d.professor_count
      acc.students += d.student_count
      acc.courses += d.course_count
      acc.atRisk += d.at_risk_count
      if (d.student_count > 0) {
        acc.gpaWeighted += d.avg_gpa * d.student_count
        acc.gpaWeight += d.student_count
      }
      return acc
    },
    { profs: 0, students: 0, courses: 0, atRisk: 0, gpaWeighted: 0, gpaWeight: 0 },
  )
  const facultyGpa = totals.gpaWeight > 0 ? totals.gpaWeighted / totals.gpaWeight : 0

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">
        {/* Header */}
        <header className="mb-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
                <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
                  Department Directory
                </p>
              </div>
              <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
                Your departments
              </h1>
              <p className="text-sm" style={{ color: C.textMuted }}>
                {isLoading
                  ? 'Loading…'
                  : `${departments.length} department${departments.length === 1 ? '' : 's'} in your faculty`}
                {!isLoading && totals.atRisk > 0 && (
                  <span className="inline-flex items-center gap-1 ml-2 font-semibold" style={{ color: ACCENT_CLAY.color }}>
                    <AlertTriangle className="size-3.5" />
                    {totals.atRisk} student{totals.atRisk === 1 ? '' : 's'} at risk
                  </span>
                )}
              </p>
            </div>

            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-all hover:-translate-y-0.5 hover:shadow-lg shrink-0"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff', boxShadow: '0 8px 20px -10px rgba(31,42,56,0.5)' }}
            >
              <Plus className="size-4" /> Create new department
            </button>
          </div>
        </header>

        {/* Faculty summary band */}
        {!isLoading && departments.length > 0 && (
          <div
            className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-2xl overflow-hidden mb-10"
            style={{ backgroundColor: C.border, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -10px rgba(31,42,56,0.12)' }}
          >
            <SummaryStat icon={Users} label="Professors" value={totals.profs} accent={ACCENT_NAVY} />
            <SummaryStat icon={GraduationCap} label="Students" value={totals.students} accent={ACCENT_SAGE} />
            <SummaryStat icon={BookOpen} label="Courses" value={totals.courses} accent={ACCENT_GOLD} />
            <SummaryStat icon={Award} label="Faculty GPA" value={facultyGpa.toFixed(2)} accent={gpaAccent(facultyGpa)} />
          </div>
        )}

        {createOpen && <CreateDepartmentModal onClose={() => setCreateOpen(false)} />}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[220px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : departments.length === 0 ? (
          <div className="rounded-2xl p-12 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}
          >
            <div
              className="size-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
            >
              <Building2 className="size-6" />
            </div>
            <p className="font-serif mb-1" style={{ fontSize: '1.125rem', color: C.navyDark }}>
              No departments yet
            </p>
            <p className="text-sm mb-5" style={{ color: C.textMuted }}>
              Create your first department to start building out your faculty.
            </p>
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold transition-all hover:-translate-y-0.5"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
            >
              <Plus className="size-4" /> Create new department
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {departments.map((d) => <DeptCard key={d.id} d={d} />)}
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryStat({
  icon: Icon, label, value, accent,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  value: number | string
  accent: Accent
}) {
  return (
    <div className="flex items-center gap-3 px-5 py-4" style={{ backgroundColor: C.bgCard }}>
      <div
        className="size-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ backgroundColor: accent.bg, color: accent.color }}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[9px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
          {label}
        </p>
        <p className="font-serif" style={{ fontSize: '1.5rem', lineHeight: 1.1, color: C.navyDark }}>
          {value}
        </p>
      </div>
    </div>
  )
}

function DeptCard({ d }: { d: DeanDepartmentSummary }) {
  const accent = gpaAccent(d.avg_gpa)
  const gpaPct = Math.max(0, Math.min(100, (d.avg_gpa / 4) * 100))
  return (
    <Link
      to={`/departments/${d.id}`}
      className="group relative block rounded-2xl p-6 pl-7 overflow-hidden transition-all hover:-translate-y-1 hover:shadow-xl"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      {/* GPA-health accent strip */}
      <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: accent.color }} />
      {/* Hover wash */}
      <span
        aria-hidden
        className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none"
        style={{ background: `linear-gradient(135deg, ${accent.tint}, transparent 60%)` }}
      />

      <div className="relative">
        <div className="flex items-start gap-3 mb-4">
          <div
            className="size-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
          >
            <Building2 className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span
                className="text-[10px] tracking-[0.25em] uppercase font-semibold px-2 py-0.5 rounded"
                style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
              >
                {d.code}
              </span>
              {d.at_risk_count > 0 && (
                <span
                  className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded"
                  style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
                >
                  <AlertTriangle className="size-3" />
                  {d.at_risk_count} at risk
                </span>
              )}
            </div>
            <h3 className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.2, color: C.navyDark }}>
              {d.name}
            </h3>
            <p className="text-[11px] mt-1" style={{ color: C.textMuted }}>
              Head: {d.head?.name ? <strong style={{ color: C.textBody }}>{d.head.name}</strong> : <em>Vacant</em>}
            </p>
          </div>
          <ChevronRight className="size-4 mt-2 flex-shrink-0 transition-transform group-hover:translate-x-1" style={{ color: C.textMuted }} />
        </div>

        <div className="grid grid-cols-4 gap-2 pt-4" style={{ borderTop: `1px solid ${C.borderSoft}` }}>
          <Mini icon={Users}         label="Profs"    value={d.professor_count} accent={ACCENT_NAVY} />
          <Mini icon={GraduationCap} label="Students" value={d.student_count}   accent={ACCENT_SAGE} />
          <Mini icon={BookOpen}      label="Courses"  value={d.course_count}    accent={ACCENT_GOLD} />
          <Mini icon={Award}         label="GPA"      value={d.avg_gpa.toFixed(2)} accent={accent} />
        </div>

        {/* GPA health bar */}
        <div className="mt-4 flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: C.bgCardSoft }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${gpaPct}%`, backgroundColor: accent.color }}
            />
          </div>
          <span className="text-[9px] tracking-[0.18em] uppercase font-semibold" style={{ color: accent.color }}>
            {d.avg_gpa >= 3.3 ? 'Strong' : d.avg_gpa >= 2.0 ? 'Stable' : 'Needs care'}
          </span>
        </div>
      </div>
    </Link>
  )
}

function Mini({
  icon: Icon, label, value, accent,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  value: number | string
  accent: Accent
}) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-0.5" style={{ color: accent.color }}>
        <Icon className="size-3" />
        <p className="text-[9px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
          {label}
        </p>
      </div>
      <p className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.1, color: C.navyDark }}>
        {value}
      </p>
    </div>
  )
}
function CreateDepartmentModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [sourceType, setSourceType] = useState<'hod' | 'prof'>('hod')
  const [headId, setHeadId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data: heads = [] } = useFacultyDepartmentHeads()
  const { data: profs = [] } = useFacultyProfessors()
  const create = useCreateDepartment()

  const submit = async () => {
    setError(null)
    if (!name.trim() || !code.trim()) {
      setError('Name and code are required.')
      return
    }
    if (headId == null) {
      setError('Pick a founding HoD or a professor to promote.')
      return
    }
    try {
      await create.mutateAsync({
        name: name.trim(),
        code: code.trim(),
        description: description.trim() || null,
        head_dept_head_id: sourceType === 'hod' ? headId : null,
        head_professor_id: sourceType === 'prof' ? headId : null,
      })
      onClose()
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(typeof msg === 'string' ? msg : 'Something went wrong.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl p-6"
        style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 8px 32px -8px rgba(31,42,56,0.2)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif" style={{ fontSize: '1.25rem', color: C.navyDark }}>
            New department
          </h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-50" style={{ color: C.textMuted }}>
            <XIcon className="size-4" />
          </button>
        </div>
        <div className="space-y-3">
          <label className="block">
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 rounded-lg px-3 py-2 text-sm outline-none"
              style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody }}
              placeholder="e.g. Biomedical Engineering" />
          </label>
          <label className="block">
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full mt-1 rounded-lg px-3 py-2 text-sm outline-none"
              style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody }}
              placeholder="e.g. BME" />
          </label>
          <label className="block">
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>Description</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              className="w-full mt-1 rounded-lg px-3 py-2 text-sm outline-none resize-none"
              rows={2}
              style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody }} />
          </label>

          <div>
            <p className="text-[10px] tracking-[0.22em] uppercase font-semibold mb-2" style={{ color: C.goldDark }}>
              Founding HoD source
            </p>
            <div className="flex gap-2 mb-2">
              {(['hod', 'prof'] as const).map((t) => (
                <button key={t}
                  onClick={() => { setSourceType(t); setHeadId(null) }}
                  className="px-3 py-1.5 text-[11px] tracking-[0.18em] uppercase font-semibold rounded-full"
                  style={{
                    backgroundColor: sourceType === t ? C.navyDark : C.bgCard,
                    color: sourceType === t ? '#fff' : C.textBody,
                    border: `1px solid ${sourceType === t ? C.navyDark : C.border}`,
                  }}
                >
                  {t === 'hod' ? 'Transfer HoD' : 'Promote prof'}
                </button>
              ))}
            </div>
            <select
              value={headId ?? ''}
              onChange={(e) => setHeadId(e.target.value ? Number(e.target.value) : null)}
              className="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody }}
            >
              <option value="">
                {sourceType === 'hod' ? 'Pick an existing HoD…' : 'Pick a professor to promote…'}
              </option>
              {(sourceType === 'hod' ? heads : profs).map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {sourceType === 'hod'
                    ? `${(opt as { name: string }).name} — currently ${(opt as { department?: string }).department ?? 'unassigned'}`
                    : `${(opt as { title?: string }).title ? `${(opt as { title?: string }).title} ` : ''}${(opt as { name: string }).name} — ${(opt as { department: string }).department}`}
                </option>
              ))}
            </select>
            {sourceType === 'prof' && (
              <p className="text-[11px] mt-1.5" style={{ color: C.textMuted }}>
                The professor will also be moved to this new department.
              </p>
            )}
          </div>

          {error && (
            <p className="text-[12px]" style={{ color: ACCENT_CLAY.color }}>
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              disabled={create.isPending}
              onClick={submit}
              className="inline-flex items-center gap-1 text-[12px] font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
              style={{ backgroundColor: C.navyDark, color: '#fff' }}
            >
              <Check className="size-3.5" /> {create.isPending ? 'Creating…' : 'Create department'}
            </button>
            <button onClick={onClose} className="text-[12px] px-4 py-2 rounded-lg" style={{ color: C.textMuted }}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
