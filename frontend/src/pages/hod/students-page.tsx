import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDepartmentStudents } from '@/hooks/queries/use_hod_queries'
import {
  Search, X, GraduationCap, AlertCircle, Users as UsersIcon, Award,
} from 'lucide-react'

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

type YearFilter   = 'all' | 1 | 2 | 3 | 4 | 5
type StatusFilter = 'all' | 'at_risk' | 'on_track'
type SortKey      = 'name' | 'gpa_desc' | 'gpa_asc' | 'year_asc' | 'year_desc'

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'name',       label: 'Name (A → Z)' },
  { value: 'gpa_desc',   label: 'GPA · high to low' },
  { value: 'gpa_asc',    label: 'GPA · low to high' },
  { value: 'year_asc',   label: 'Year · juniors first' },
  { value: 'year_desc',  label: 'Year · seniors first' },
]

const YEAR_PILLS: Array<{ value: YearFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 1,     label: 'Year 1' },
  { value: 2,     label: 'Year 2' },
  { value: 3,     label: 'Year 3' },
  { value: 4,     label: 'Year 4' },
  { value: 5,     label: 'Year 5+' },
]

export default function HodStudentsPage() {
  const { data: students = [], isLoading } = useDepartmentStudents()
  const [query, setQuery]   = useState('')
  const [year, setYear]     = useState<YearFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSort]     = useState<SortKey>('name')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    let r = students.filter((s) => {
      if (year !== 'all' && s.year_level !== year) return false
      if (status === 'at_risk'  && !s.at_risk)     return false
      if (status === 'on_track' &&  s.at_risk)     return false
      if (q) {
        const haystack = `${s.first_name} ${s.last_name} ${s.student_number}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
    r = [...r].sort((a, b) => {
      switch (sort) {
        case 'gpa_desc':  return b.gpa - a.gpa
        case 'gpa_asc':   return a.gpa - b.gpa
        case 'year_asc':  return a.year_level - b.year_level || a.last_name.localeCompare(b.last_name)
        case 'year_desc': return b.year_level - a.year_level || a.last_name.localeCompare(b.last_name)
        default:          return `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`)
      }
    })
    return r
  }, [students, query, year, status, sort])

  const totalAtRisk = students.filter((s) => s.at_risk).length

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Hero */}
        <header className="mb-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Student Directory
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Your students
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : (
              <>
                {students.length} student{students.length === 1 ? '' : 's'}
                {totalAtRisk > 0 && (
                  <>
                    {' · '}
                    <span style={{ color: ACCENT_CLAY.color, fontWeight: 600 }}>
                      {totalAtRisk} at risk
                    </span>
                  </>
                )}
              </>
            )}
          </p>
        </header>

        {/* Filter pills */}
        <section className="mb-4 flex flex-wrap items-center gap-2">
          {YEAR_PILLS.map((p) => {
            const active = year === p.value
            return (
              <button
                key={String(p.value)}
                onClick={() => setYear(p.value)}
                className="rounded-full px-3.5 py-1.5 text-[11px] tracking-[0.18em] uppercase font-semibold transition-all"
                style={{
                  backgroundColor: active ? C.navyDark : C.bgCard,
                  color: active ? '#fff' : C.textBody,
                  border: `1px solid ${active ? C.navyDark : C.border}`,
                }}
              >
                {p.label}
              </button>
            )
          })}
          <span className="h-5 w-px mx-1" style={{ backgroundColor: C.border }} />
          {([
            { value: 'all',      label: 'All' },
            { value: 'at_risk',  label: 'At risk' },
            { value: 'on_track', label: 'On track' },
          ] as { value: StatusFilter; label: string }[]).map((p) => {
            const active = status === p.value
            const isRisk = p.value === 'at_risk'
            return (
              <button
                key={p.value}
                onClick={() => setStatus(p.value)}
                className="rounded-full px-3.5 py-1.5 text-[11px] tracking-[0.18em] uppercase font-semibold transition-all"
                style={{
                  backgroundColor: active ? (isRisk ? ACCENT_CLAY.color : C.navyDark) : C.bgCard,
                  color: active ? '#fff' : C.textBody,
                  border: `1px solid ${active ? (isRisk ? ACCENT_CLAY.color : C.navyDark) : C.border}`,
                }}
              >
                {p.label}
              </button>
            )
          })}
        </section>

        {/* Search + sort */}
        <section className="mb-8 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or student number…"
              className="w-full rounded-xl pl-10 pr-9 py-2.5 text-sm outline-none"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-50"
                title="Clear"
              >
                <X className="size-3.5" style={{ color: C.textMuted }} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-xl px-3 py-2.5 text-sm outline-none cursor-pointer"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </section>

        {/* List */}
        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[92px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <UsersIcon className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {query || year !== 'all' || status !== 'all'
                ? 'No students match the current filters.'
                : 'No students in your department yet.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((s) => <StudentRow key={s.id} s={s} />)}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Row ─────────────────────────────────────────────────────────────────────

function gpaAccent(gpa: number): Accent {
  if (gpa >= 3.3) return ACCENT_SAGE
  if (gpa >= 2.0) return ACCENT_GOLD
  return ACCENT_CLAY
}

function StudentRow({ s }: { s: import('@/types').HodDepartmentStudent }) {
  const initials = `${s.first_name[0] ?? ''}${s.last_name[0] ?? ''}`.toUpperCase()
  const accent = gpaAccent(s.gpa)
  const yearLabel = s.year_level === 5 ? 'Year 5+' : `Year ${s.year_level}`

  return (
    <Link
      to={`/students/${s.id}`}
      className="group block rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div
          className="size-11 rounded-xl flex items-center justify-center flex-shrink-0 text-white text-sm font-semibold"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
        >
          {initials}
        </div>

        {/* Identity */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[14px] font-semibold truncate" style={{ color: C.navyDark }}>
              {s.first_name} {s.last_name}
            </h3>
            <span
              className="text-[10px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
              style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
            >
              {yearLabel}
            </span>
            {s.at_risk && (
              <span
                className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded"
                style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
              >
                <AlertCircle className="size-3" />
                at risk
              </span>
            )}
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>
            #{s.student_number} · {s.credits_earned} credit{s.credits_earned === 1 ? '' : 's'} earned
            {s.academic_status && s.academic_status !== 'active' && (
              <> · <span style={{ color: ACCENT_CLAY.color, fontWeight: 600 }}>{s.academic_status}</span></>
            )}
          </p>
        </div>

        {/* GPA pill */}
        <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0"
          style={{ backgroundColor: accent.bg, color: accent.color }}
        >
          <Award className="size-4" />
          <div>
            <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none">GPA</p>
            <p className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.1 }}>
              {s.gpa.toFixed(2)}
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}

// Suppress unused-warning for GraduationCap — kept as a future-proof handle if you
// want to add a "view academic record" CTA on each row.
export type _Unused = typeof GraduationCap
