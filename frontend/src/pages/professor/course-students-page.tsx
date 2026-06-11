import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowUpRight, Check, X, Pencil, Users, Search, Loader2,
  CheckCircle2, Clock, Filter,
} from 'lucide-react'
import {
  useCourseStudents,
  useProfessorCourses,
  useUpdateGrade,
} from '@/hooks/queries/use-professor-queries'
import type { CourseStudent, Grade, SemesterType } from '@/types'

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
  success: '#3a7a4f',
  successSoft: '#e3f2e8',
  danger: '#c0392b',
  dangerSoft: '#fde8e5',
} as const

type Accent = { color: string; gradFrom: string; gradTo: string }
// Refined earth-tone palette — all desaturated and warm, so the avatars feel
// "of the same family" as the cream + navy + gold editorial theme rather than
// six primary-bright dots fighting for attention.
const AVATAR_ACCENTS: Accent[] = [
  { color: '#34516e', gradFrom: '#34516e', gradTo: '#4a6987' }, // deep slate navy
  { color: '#a78462', gradFrom: '#a78462', gradTo: '#c19f7d' }, // antique gold
  { color: '#9a6450', gradFrom: '#9a6450', gradTo: '#b78568' }, // burnt terracotta
  { color: '#778769', gradFrom: '#778769', gradTo: '#94a585' }, // muted forest
  { color: '#8a6878', gradFrom: '#8a6878', gradTo: '#a78498' }, // dusty mauve
  { color: '#5a7080', gradFrom: '#5a7080', gradTo: '#74899a' }, // foggy slate
]

function pickAvatarAccent(seed: string | number): Accent {
  const n = typeof seed === 'number' ? seed : seed.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return AVATAR_ACCENTS[n % AVATAR_ACCENTS.length] ?? AVATAR_ACCENTS[0]!
}

function initials(first: string, last: string): string {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?'
}

const GRADE_OPTIONS: Grade[] = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F', 'I', 'W']
const VALID_SEMESTERS: SemesterType[] = ['Fall', 'Spring', 'Summer', 'Winter']

function toSemester(v: string | null): SemesterType {
  return v && (VALID_SEMESTERS as string[]).includes(v) ? (v as SemesterType) : 'Spring'
}

type StatusFilter = 'all' | 'pending' | 'graded'

export default function CourseStudentsPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const [searchParams] = useSearchParams()
  const semester = toSemester(searchParams.get('semester'))
  const courseIdNum = Number(courseId)

  const { data: students = [], isLoading } = useCourseStudents(courseIdNum, semester, Number.isFinite(courseIdNum))
  const { data: courses = [] } = useProfessorCourses()
  const course = courses.find((c) => c.id === courseIdNum)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const filtered = useMemo(() => {
    return students.filter((s) => {
      // status filter
      if (statusFilter === 'graded' && s.grade == null) return false
      if (statusFilter === 'pending' && s.grade != null) return false
      // search
      if (!search) return true
      const q = search.toLowerCase()
      return (
        s.first_name.toLowerCase().includes(q) ||
        s.last_name.toLowerCase().includes(q) ||
        s.student_number.includes(q)
      )
    })
  }, [students, search, statusFilter])

  const gradedCount = students.filter((s) => s.grade != null).length
  const pendingCount = students.length - gradedCount
  const gradedPct = students.length > 0 ? Math.round((gradedCount / students.length) * 100) : 0

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Back link */}
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.25em] uppercase font-semibold mb-6 transition-colors hover:underline"
          style={{ color: C.gold }}
        >
          <ArrowLeft className="size-3.5" /> Back to courses
        </Link>

        {/* Hero */}
        <header className="mb-8">
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
            {course?.code ?? `Course #${courseIdNum}`} · {semester} · Roster
          </p>
          <h1 className="font-serif mb-5" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
            {course?.name ?? 'Course Roster'}
          </h1>

          {/* Stat strip */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <StatPill icon={Users} label={`${students.length} enrolled`} tone="navy" />
            <StatPill icon={CheckCircle2} label={`${gradedCount} graded`} tone="success" />
            <StatPill icon={Clock} label={`${pendingCount} pending`} tone={pendingCount > 0 ? 'gold' : 'muted'} />
          </div>

          {/* Grading progress bar */}
          {students.length > 0 && (
            <div className="max-w-md">
              <div className="flex items-center justify-between text-[11px] mb-1.5" style={{ color: C.textMuted }}>
                <span>Grading progress</span>
                <span className="font-semibold" style={{ color: C.navyDark }}>{gradedPct}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: C.bgCardSoft }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${gradedPct}%`,
                    background: `linear-gradient(90deg, ${C.gold}, #d4b08a)`,
                  }}
                />
              </div>
            </div>
          )}
        </header>

        {/* Search + filters */}
        <div className="mb-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl flex-1 transition-shadow focus-within:shadow-md"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <Search className="size-4" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or student ID…"
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: C.navyDark }}
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-xs" style={{ color: C.textMuted }}>
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Filter chips */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}>
            <Filter className="size-3.5 mx-2" style={{ color: C.textMuted }} />
            {(['all', 'pending', 'graded'] as StatusFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className="h-7 px-3 rounded-lg text-xs font-semibold transition-colors capitalize"
                style={statusFilter === f
                  ? { background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }
                  : { backgroundColor: 'transparent', color: C.textBody }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Roster */}
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="py-16 text-center rounded-2xl"
            style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}
          >
            <Users className="size-8 mx-auto mb-3" style={{ color: C.navySoft }} />
            <p className="text-sm font-semibold" style={{ color: C.navyDark }}>
              {students.length === 0 ? 'No students enrolled yet' : 'No students match your filter'}
            </p>
            <p className="text-xs mt-1" style={{ color: C.textMuted }}>
              {students.length === 0
                ? 'Enrolled students will appear here once registration opens for this semester.'
                : 'Try clearing the search or switching the filter.'}
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl overflow-hidden"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
          >
            {filtered.map((s, i) => (
              <StudentRow key={s.enrollment_id} student={s} isLast={i === filtered.length - 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Stat pill ───────────────────────────────────────────────────────────────

function StatPill({
  icon: Icon, label, tone,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  tone: 'navy' | 'gold' | 'success' | 'muted'
}) {
  const bg = {
    navy: 'rgba(58, 85, 114, 0.12)',
    gold: 'rgba(184, 148, 108, 0.16)',
    success: C.successSoft,
    muted: C.bgCardSoft,
  }[tone]
  const fg = {
    navy: '#3a5572',
    gold: C.gold,
    success: C.success,
    muted: C.textMuted,
  }[tone]
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: bg, color: fg }}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

// ── Status badge ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    enrolled:    { bg: 'rgba(58, 85, 114, 0.12)', color: '#3a5572' },
    in_progress: { bg: 'rgba(58, 85, 114, 0.12)', color: '#3a5572' },
    completed:   { bg: C.successSoft, color: C.success },
    withdrawn:   { bg: C.bgCardSoft, color: C.textMuted },
    failed:      { bg: C.dangerSoft, color: C.danger },
  }
  const s = styles[status] ?? styles.enrolled!
  return (
    <span
      className="inline-block px-2.5 py-1 text-[10px] tracking-[0.18em] uppercase font-semibold rounded-full"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      {status.replace('_', ' ')}
    </span>
  )
}

// ── Student row ─────────────────────────────────────────────────────────────

function StudentRow({ student, isLast }: { student: CourseStudent; isLast: boolean }) {
  const accent = pickAvatarAccent(student.student_id ?? student.student_number)
  return (
    <div
      className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-black/[0.015]"
      style={{ borderBottom: isLast ? 'none' : `1px solid ${C.borderSoft}` }}
    >
      {/* Avatar */}
      <div
        className="size-10 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0"
        style={{
          background: `linear-gradient(135deg, ${accent.gradFrom}, ${accent.gradTo})`,
          boxShadow: `0 2px 8px -2px ${accent.color}33`,
        }}
      >
        {initials(student.first_name, student.last_name)}
      </div>

      {/* Name + ID */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: C.navyDark }}>
          {student.first_name} {student.last_name}
        </p>
        <p className="text-[11px] mt-0.5 font-mono" style={{ color: C.textMuted }}>
          {student.student_number}
        </p>
      </div>

      {/* Status (hidden on small) */}
      <div className="hidden sm:block flex-shrink-0">
        <StatusBadge status={student.status} />
      </div>

      {/* Grade */}
      <div className="flex-shrink-0">
        <GradeEditor enrollmentId={student.enrollment_id} currentGrade={student.grade} />
      </div>

      {/* Transcript link */}
      <Link
        to={`/students/${student.student_id}/academic`}
        className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase opacity-70 group-hover:opacity-100 transition-opacity"
        style={{ color: C.gold }}
        title="View transcript"
      >
        Transcript
        <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </Link>
    </div>
  )
}

// ── Grade editor ────────────────────────────────────────────────────────────

function GradeEditor({
  enrollmentId,
  currentGrade,
}: {
  enrollmentId: number
  currentGrade: Grade | null
}) {
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState<Grade | ''>(currentGrade ?? '')
  const [error, setError] = useState<string | null>(null)
  const { mutate, isPending } = useUpdateGrade()

  const save = () => {
    if (!selected) {
      setError('Pick a grade')
      return
    }
    setError(null)
    mutate(
      { enrollmentId, payload: { grade: selected } },
      {
        onSuccess: () => setEditing(false),
        onError: () => setError('Failed to save'),
      },
    )
  }

  const cancel = () => {
    setSelected(currentGrade ?? '')
    setError(null)
    setEditing(false)
  }

  if (!editing) {
    const hasGrade = currentGrade != null
    return (
      <button
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:shadow-sm min-w-[88px] justify-center"
        style={hasGrade
          ? { background: `linear-gradient(135deg, ${C.gold}, #d4b08a)`, color: '#fff' }
          : { backgroundColor: C.bgCardSoft, color: C.textMuted, border: `1px solid ${C.border}` }}
      >
        {currentGrade ?? 'Not set'}
        <Pencil className="size-3 opacity-70" />
      </button>
    )
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="inline-flex items-center gap-1.5">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value as Grade | '')}
          disabled={isPending}
          className="px-2 py-1.5 rounded-lg text-xs font-semibold outline-none"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${C.border}`, color: C.navyDark }}
          autoFocus
        >
          <option value="">—</option>
          {GRADE_OPTIONS.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <button
          onClick={save}
          disabled={isPending}
          className="size-7 flex items-center justify-center rounded-lg disabled:opacity-50"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#ffffff' }}
          aria-label="Save grade"
        >
          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
        </button>
        <button
          onClick={cancel}
          disabled={isPending}
          className="size-7 flex items-center justify-center rounded-lg disabled:opacity-50"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${C.border}`, color: C.textBody }}
          aria-label="Cancel"
        >
          <X className="size-3.5" />
        </button>
      </div>
      {error && <span className="text-[10px]" style={{ color: C.danger }}>{error}</span>}
    </div>
  )
}
