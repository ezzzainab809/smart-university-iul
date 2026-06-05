import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Search, X, MapPin, Clock, Calendar,
} from 'lucide-react'
import { useDepartmentExams } from '@/hooks/queries/use_hod_queries'
import type { HodDepartmentExam } from '@/types'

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

type WhenFilter = 'upcoming' | 'past' | 'all'
type TypeFilter = 'all' | 'midterm' | 'final' | 'quiz' | 'practical'

const WHEN_PILLS: { value: WhenFilter; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past',     label: 'Past' },
  { value: 'all',      label: 'All' },
]

const TYPE_PILLS: { value: TypeFilter; label: string }[] = [
  { value: 'all',       label: 'All types' },
  { value: 'midterm',   label: 'Midterm' },
  { value: 'final',     label: 'Final' },
  { value: 'quiz',      label: 'Quiz' },
  { value: 'practical', label: 'Practical' },
]

const TYPE_ACCENT: Record<string, Accent> = {
  midterm:   ACCENT_GOLD,
  final:     ACCENT_CLAY,
  quiz:      ACCENT_NAVY,
  practical: ACCENT_SAGE,
}

function fmtTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}
function fmtDate(d: string): string {
  // Render as "Mon, Nov 24"
  try {
    const dt = new Date(d + 'T00:00:00')
    return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  } catch {
    return d
  }
}

export default function HodExamsPage() {
  const { data: exams = [], isLoading } = useDepartmentExams()
  const [when, setWhen]   = useState<WhenFilter>('upcoming')
  const [type, setType]   = useState<TypeFilter>('all')
  const [query, setQuery] = useState('')

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = exams.filter((e) => {
      if (when === 'upcoming' && !e.is_upcoming) return false
      if (when === 'past'     &&  e.is_upcoming) return false
      if (type !== 'all' && e.exam_type !== type) return false
      if (q) {
        const hay = `${e.course_code} ${e.course_name} ${e.location ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    // Group by exam_date so the user sees one card per day.
    const byDate: Record<string, HodDepartmentExam[]> = {}
    for (const e of filtered) (byDate[e.exam_date] ??= []).push(e)
    const keys = Object.keys(byDate).sort()
    return keys.map((k) => ({
      date: k,
      exams: byDate[k]!.sort((a, b) => a.start_time.localeCompare(b.start_time)),
    }))
  }, [exams, when, type, query])

  const totalShown = grouped.reduce((s, g) => s + g.exams.length, 0)
  const upcomingCount = exams.filter((e) => e.is_upcoming).length

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Hero */}
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Exam Calendar
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Department exams
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : (
              <>
                {totalShown} of {exams.length} exam{exams.length === 1 ? '' : 's'}
                {upcomingCount > 0 && <> · {upcomingCount} upcoming</>}
              </>
            )}
          </p>
        </header>

        {/* When + type pills */}
        <section className="mb-3 flex flex-wrap items-center gap-2">
          {WHEN_PILLS.map((p) => {
            const active = when === p.value
            return (
              <button
                key={p.value}
                onClick={() => setWhen(p.value)}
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
        </section>

        <section className="mb-4 flex flex-wrap items-center gap-2">
          {TYPE_PILLS.map((p) => {
            const active = type === p.value
            return (
              <button
                key={p.value}
                onClick={() => setType(p.value)}
                className="rounded-full px-3.5 py-1.5 text-[11px] tracking-[0.18em] uppercase font-semibold transition-all"
                style={{
                  backgroundColor: active ? C.goldDark : C.bgCard,
                  color: active ? '#fff' : C.textBody,
                  border: `1px solid ${active ? C.goldDark : C.border}`,
                }}
              >
                {p.label}
              </button>
            )
          })}
        </section>

        {/* Search */}
        <section className="mb-8">
          <div className="relative">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by course code, name, or location…"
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
        </section>

        {/* List */}
        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[140px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <ClipboardList className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {exams.length === 0
                ? 'No exams scheduled for this department.'
                : 'No exams match the current filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.map((g) => (
              <DateGroup key={g.date} date={g.date} exams={g.exams} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function DateGroup({ date, exams }: { date: string; exams: HodDepartmentExam[] }) {
  return (
    <section
      className="rounded-2xl p-5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center gap-3 mb-4">
        <Calendar className="size-4" style={{ color: C.navySoft }} />
        <h2 className="font-serif" style={{ fontSize: '1.0625rem', lineHeight: 1.2, color: C.navyDark }}>
          {fmtDate(date)}
        </h2>
        <span className="text-[11px] ml-auto" style={{ color: C.textMuted }}>
          {exams.length} exam{exams.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {exams.map((e) => <ExamCard key={e.id} e={e} />)}
      </div>
    </section>
  )
}

function ExamCard({ e }: { e: HodDepartmentExam }) {
  const accent = TYPE_ACCENT[e.exam_type] ?? ACCENT_NAVY

  return (
    <Link
      to={`/courses/${e.course_id}`}
      className="group relative block rounded-xl pl-4 pr-3.5 py-3 transition-all hover:-translate-y-0.5 hover:shadow-md overflow-hidden"
      style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
    >
      <span
        aria-hidden
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ backgroundColor: accent.color }}
      />

      <div className="flex items-center gap-2 mb-1.5">
        <Clock className="size-3" style={{ color: accent.color }} />
        <span className="text-[11px] font-semibold tracking-wide" style={{ color: accent.color }}>
          {fmtTime(e.start_time)} – {fmtTime(e.end_time)}
        </span>
        <span className="ml-auto text-[10px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
          style={{ color: accent.color, backgroundColor: accent.bg }}
        >
          {e.exam_type}
        </span>
      </div>

      <div className="flex items-baseline gap-2 mb-0.5">
        <p className="font-semibold text-[13px]" style={{ color: C.navyDark }}>
          {e.course_code}
        </p>
        <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
          Sec {e.section_code}
        </span>
      </div>
      <p className="text-[11px] truncate mb-1.5" style={{ color: C.textBody }}>
        {e.course_name}
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px]" style={{ color: C.textMuted }}>
        {e.location && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" />
            {e.location}
          </span>
        )}
        <span>{e.enrolled_count} student{e.enrolled_count === 1 ? '' : 's'}</span>
      </div>
    </Link>
  )
}
