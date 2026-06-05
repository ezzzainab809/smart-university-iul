import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar, MapPin, Clock, Search, X, Users as UsersIcon, BookOpen,
} from 'lucide-react'
import { useDepartmentSchedule } from '@/hooks/queries/use_hod_queries'
import type { HodScheduleEntry } from '@/types'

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
const ACCENTS: Accent[] = [
  { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)',  tint: 'rgba(58, 85, 114, 0.05)' },
  { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.06)' },
  { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.05)' },
  { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)',  tint: 'rgba(176, 104, 72, 0.05)' },
]

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
type DayFilter = 'all' | (typeof DAYS)[number]
type YearFilter = 'all' | 1 | 2 | 3 | 4 | 5

const DAY_PILLS: { value: DayFilter; label: string }[] = [
  { value: 'all',       label: 'All week' },
  { value: 'Monday',    label: 'Mon' },
  { value: 'Tuesday',   label: 'Tue' },
  { value: 'Wednesday', label: 'Wed' },
  { value: 'Thursday',  label: 'Thu' },
  { value: 'Friday',    label: 'Fri' },
  { value: 'Saturday',  label: 'Sat' },
]

const YEAR_PILLS: { value: YearFilter; label: string }[] = [
  { value: 'all', label: 'All years' },
  { value: 1,     label: 'Year 1' },
  { value: 2,     label: 'Year 2' },
  { value: 3,     label: 'Year 3' },
  { value: 4,     label: 'Year 4' },
  { value: 5,     label: 'Year 5+' },
]

function fmtTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}

// Course code → academic year (CCE410 → 4, CCE200 → 2, CCE500+ → 5).
// Reads the first digit immediately after the letters.
function yearFromCode(code: string): number | null {
  const m = code.match(/[A-Za-z]+(\d)/)
  if (!m) return null
  const lvl = Number(m[1])
  if (lvl <= 0) return null
  return lvl >= 5 ? 5 : lvl
}

// Deterministic accent per instructor so blocks cluster visually by professor.
function accentFor(key: string): Accent {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  return ACCENTS[Math.abs(h) % ACCENTS.length]!
}

export default function HodSchedulePage() {
  const { data, isLoading } = useDepartmentSchedule()
  const entries = data?.schedule ?? []

  const [day, setDay]    = useState<DayFilter>('all')
  const [year, setYear]  = useState<YearFilter>('all')
  const [profId, setProf] = useState<number | 'all'>('all')
  const [query, setQuery] = useState('')

  // Distinct professors for the filter dropdown.
  const professors = useMemo(() => {
    const map = new Map<number, string>()
    for (const e of entries) {
      if (e.instructor_id != null && e.instructor_name) {
        map.set(e.instructor_id, e.instructor_name)
      }
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [entries])

  // Apply filters then group by day.
  const byDay = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = entries.filter((e) => {
      if (day !== 'all' && e.day_of_week !== day) return false
      if (profId !== 'all' && e.instructor_id !== profId) return false
      if (year !== 'all' && yearFromCode(e.course_code) !== year) return false
      if (q) {
        const hay = `${e.course_code} ${e.course_name} ${e.room ?? ''} ${e.instructor_name ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    const grouped: Record<string, HodScheduleEntry[]> = {}
    for (const e of filtered) (grouped[e.day_of_week] ??= []).push(e)
    for (const list of Object.values(grouped)) list.sort((a, b) => a.start_time.localeCompare(b.start_time))
    return grouped
  }, [entries, day, year, profId, query])

  const visibleDays = DAYS.filter((d) => (byDay[d]?.length ?? 0) > 0)
  const totalShown = visibleDays.reduce((s, d) => s + (byDay[d]?.length ?? 0), 0)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Hero */}
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Department Schedule
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Weekly view
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : (
              <>
                {totalShown} class{totalShown === 1 ? '' : 'es'}
                {data?.semester && <> · {data.semester}</>}
              </>
            )}
          </p>
        </header>

        {/* Day filter pills */}
        <section className="mb-3 flex flex-wrap items-center gap-2">
          {DAY_PILLS.map((p) => {
            const active = day === p.value
            return (
              <button
                key={p.value}
                onClick={() => setDay(p.value)}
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

        {/* Year filter pills */}
        <section className="mb-4 flex flex-wrap items-center gap-2">
          {YEAR_PILLS.map((p) => {
            const active = year === p.value
            return (
              <button
                key={String(p.value)}
                onClick={() => setYear(p.value)}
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

        {/* Search + professor filter */}
        <section className="mb-8 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search course code, name, or room…"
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
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
              Professor
            </span>
            <select
              value={profId}
              onChange={(e) => setProf(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="rounded-xl px-3 py-2.5 text-sm outline-none cursor-pointer max-w-[240px]"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}
            >
              <option value="all">All professors</option>
              {professors.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </div>
        </section>

        {/* Day list */}
        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[140px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : visibleDays.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <Calendar className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {entries.length === 0
                ? 'No schedule for the current semester yet.'
                : 'No classes match the current filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {visibleDays.map((d) => (
              <DayBlock key={d} day={d} entries={byDay[d] ?? []} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function DayBlock({ day, entries }: { day: string; entries: HodScheduleEntry[] }) {
  return (
    <section
      className="rounded-2xl p-5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center gap-3 mb-4">
        <Calendar className="size-4" style={{ color: C.navySoft }} />
        <h2 className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.2, color: C.navyDark }}>
          {day}
        </h2>
        <span className="text-[11px] ml-auto" style={{ color: C.textMuted }}>
          {entries.length} class{entries.length === 1 ? '' : 'es'}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {entries.map((e) => <ClassCard key={e.schedule_id} e={e} />)}
      </div>
    </section>
  )
}

function ClassCard({ e }: { e: HodScheduleEntry }) {
  const accent = accentFor(e.instructor_name ?? e.course_code)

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

      {/* Time strip */}
      <div className="flex items-center gap-2 mb-1.5">
        <Clock className="size-3" style={{ color: accent.color }} />
        <span className="text-[11px] font-semibold tracking-wide" style={{ color: accent.color }}>
          {fmtTime(e.start_time)} – {fmtTime(e.end_time)}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {(() => {
            const y = yearFromCode(e.course_code)
            if (y == null) return null
            return (
              <span
                className="text-[10px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
                style={{ color: C.navyDark, backgroundColor: ACCENTS[1]!.bg }}
                title={y === 5 ? 'Year 5+ course' : `Year ${y} course`}
              >
                Y{y === 5 ? '5+' : y}
              </span>
            )
          })()}
          <span className="text-[10px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
            style={{ color: C.navyDark, backgroundColor: '#fff', border: `1px solid ${C.border}` }}
          >
            Sec {e.section_code}
          </span>
        </div>
      </div>

      {/* Course */}
      <div className="flex items-baseline gap-2 mb-0.5">
        <p className="font-semibold text-[13px]" style={{ color: C.navyDark }}>
          {e.course_code}
        </p>
      </div>
      <p className="text-[11px] truncate mb-1.5" style={{ color: C.textBody }}>
        {e.course_name}
      </p>

      {/* Meta */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px]" style={{ color: C.textMuted }}>
        {e.instructor_name ? (
          <span className="flex items-center gap-1">
            <UsersIcon className="size-3" />
            {e.instructor_name}
          </span>
        ) : (
          <span className="flex items-center gap-1" style={{ fontStyle: 'italic' }}>
            <UsersIcon className="size-3" />
            No instructor
          </span>
        )}
        {(e.room || e.building) && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" />
            {[e.building, e.room].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>
    </Link>
  )
}

// Suppress unused-warning for BookOpen (kept for future "course view" CTA).
export type _Unused = typeof BookOpen
