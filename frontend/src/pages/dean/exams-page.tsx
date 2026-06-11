import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Search, X, MapPin, ChevronDown, ChevronRight, Users as UsersIcon,
} from 'lucide-react'
import { useFacultyExams } from '@/hooks/queries/use_dean_queries'
import type { DeanExamEntry } from '@/types'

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

const WHEN_PILLS = [
  { value: 'upcoming' as WhenFilter, label: 'Upcoming' },
  { value: 'past' as WhenFilter,     label: 'Past' },
  { value: 'all' as WhenFilter,      label: 'All' },
]
const TYPE_PILLS = [
  { value: 'all' as TypeFilter,       label: 'All types' },
  { value: 'midterm' as TypeFilter,   label: 'Midterm' },
  { value: 'final' as TypeFilter,     label: 'Final' },
  { value: 'quiz' as TypeFilter,      label: 'Quiz' },
  { value: 'practical' as TypeFilter, label: 'Practical' },
]
const TYPE_ACCENT: Record<string, Accent> = {
  midterm:   ACCENT_GOLD,
  final:     ACCENT_CLAY,
  quiz:      ACCENT_NAVY,
  practical: ACCENT_SAGE,
}

function fmtTime(t: string): string { return t.length >= 5 ? t.slice(0, 5) : t }
function fmtDate(d: string): string {
  try { return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) }
  catch { return d }
}

export default function DeanExamsPage() {
  const { data: exams = [], isLoading } = useFacultyExams()
  const [when, setWhen]       = useState<WhenFilter>('upcoming')
  const [type, setType]       = useState<TypeFilter>('all')
  const [deptCode, setDept]   = useState<string | 'all'>('all')
  const [query, setQuery]     = useState('')

  const departments = useMemo(() => {
    const s = new Set<string>()
    for (const e of exams) s.add(e.department_code)
    return [...s].sort()
  }, [exams])

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = exams.filter((e) => {
      if (when === 'upcoming' && !e.is_upcoming) return false
      if (when === 'past'     &&  e.is_upcoming) return false
      if (type !== 'all' && e.exam_type !== type) return false
      if (deptCode !== 'all' && e.department_code !== deptCode) return false
      if (q) {
        const hay = `${e.course_code} ${e.course_name} ${e.location ?? ''} ${e.department_code}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    const byDate: Record<string, DeanExamEntry[]> = {}
    for (const e of filtered) (byDate[e.exam_date] ??= []).push(e)
    return Object.keys(byDate).sort().map((k) => ({
      date: k,
      exams: byDate[k]!.sort((a, b) => a.start_time.localeCompare(b.start_time)),
    }))
  }, [exams, when, type, deptCode, query])

  const totalShown = grouped.reduce((s, g) => s + g.exams.length, 0)
  const upcomingCount = exams.filter((e) => e.is_upcoming).length

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Faculty Exam Calendar
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Exams
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : (
              <>{totalShown} of {exams.length} exam{exams.length === 1 ? '' : 's'}{upcomingCount > 0 && <> · {upcomingCount} upcoming</>}</>
            )}
          </p>
        </header>

        {/* Minimal filter row */}
        <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-3 border-b pb-4" style={{ borderColor: C.border }}>
          {/* When tabs */}
          <div className="flex items-center gap-5">
            {WHEN_PILLS.map((p) => {
              const active = when === p.value
              return (
                <button key={p.value} onClick={() => setWhen(p.value)}
                  className="relative text-[12px] tracking-[0.12em] uppercase font-semibold transition-colors pb-1"
                  style={{ color: active ? C.navyDark : C.textMuted }}
                >
                  {p.label}
                  {active && <span className="absolute left-0 -bottom-[17px] h-[2px] w-full" style={{ backgroundColor: C.gold }} />}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* Search */}
            <div className="relative">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="w-44 focus:w-60 rounded-lg pl-9 pr-8 py-2 text-sm outline-none transition-all"
                style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}/>
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full transition-colors hover:bg-black/5">
                  <X className="size-3.5" style={{ color: C.textMuted }} />
                </button>
              )}
            </div>
            {/* Type filter */}
            <MiniSelect value={type} onChange={(v) => setType(v as TypeFilter)} active={type !== 'all'}>
              {TYPE_PILLS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </MiniSelect>
            {/* Dept filter */}
            <MiniSelect value={deptCode} onChange={(v) => setDept(v as 'all' | string)} active={deptCode !== 'all'}>
              <option value="all">All depts</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </MiniSelect>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[140px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}>
            <ClipboardList className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {exams.length === 0 ? 'No exams scheduled for this faculty.' : 'No exams match the current filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {grouped.map((g) => (
              <section key={g.date}>
                {/* Minimal date header */}
                <div className="flex items-baseline gap-3 mb-1">
                  <h2 className="text-[11px] tracking-[0.24em] uppercase font-semibold" style={{ color: C.navyDark }}>
                    {fmtDate(g.date)}
                  </h2>
                  <span className="text-[11px]" style={{ color: C.textMuted }}>
                    {g.exams.length} exam{g.exams.length === 1 ? '' : 's'}
                  </span>
                  <span className="h-px flex-1" style={{ backgroundColor: C.border }} />
                </div>

                <div className="space-y-2.5">
                  {g.exams.map((e) => {
                    const accent = TYPE_ACCENT[e.exam_type] ?? ACCENT_NAVY
                    return (
                      <Link key={e.id} to={`/departments/${e.department_id}`}
                        className="group relative flex items-center gap-4 p-3 pr-4 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
                        style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
                        onMouseEnter={(ev) => { ev.currentTarget.style.boxShadow = '0 12px 28px -14px rgba(31,42,56,0.28)'; ev.currentTarget.style.borderColor = accent.color }}
                        onMouseLeave={(ev) => { ev.currentTarget.style.boxShadow = '0 1px 2px rgba(31,42,56,0.04)'; ev.currentTarget.style.borderColor = C.border }}
                      >
                        {/* Time block */}
                        <div
                          className="flex flex-col items-center justify-center rounded-xl px-3 py-2.5 flex-shrink-0 w-[68px] gap-0.5"
                          style={{ backgroundColor: accent.tint, border: `1px solid ${accent.bg}` }}
                        >
                          <span className="text-[14px] font-bold leading-none tabular-nums" style={{ color: accent.color }}>
                            {fmtTime(e.start_time)}
                          </span>
                          <span className="text-[10px] font-medium leading-none tabular-nums" style={{ color: C.textMuted }}>
                            {fmtTime(e.end_time)}
                          </span>
                        </div>

                        {/* Course */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <p className="font-serif text-[16px]" style={{ color: C.navyDark, lineHeight: 1.15 }}>
                              {e.course_code}
                            </p>
                            {/* Type badge with dot */}
                            <span
                              className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.1em] uppercase font-semibold px-2 py-0.5 rounded-full"
                              style={{ color: accent.color, backgroundColor: accent.bg }}
                            >
                              <span className="size-1.5 rounded-full" style={{ backgroundColor: accent.color }} />
                              {e.exam_type}
                            </span>
                          </div>
                          <p className="text-[12.5px] truncate" style={{ color: C.textBody }}>
                            {e.course_name}
                            <span style={{ color: C.textMuted }}> · {e.department_code} · Sec {e.section_code}</span>
                          </p>
                        </div>

                        {/* Meta */}
                        <div className="flex items-center gap-3.5 text-[11.5px] flex-shrink-0" style={{ color: C.textMuted }}>
                          {e.location && (
                            <span className="hidden sm:flex items-center gap-1.5">
                              <MapPin className="size-3.5" style={{ color: C.gold }} />{e.location}
                            </span>
                          )}
                          <span className="hidden sm:flex items-center gap-1.5">
                            <UsersIcon className="size-3.5" style={{ color: C.navySoft }} />
                            {e.enrolled_count}
                          </span>
                          <ChevronRight className="size-4 transition-all -translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100" style={{ color: accent.color }} />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function MiniSelect({
  value, onChange, active, children,
}: {
  value: string
  onChange: (v: string) => void
  active: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none rounded-lg pl-3 pr-8 py-2 text-sm outline-none cursor-pointer transition-colors"
        style={{
          backgroundColor: C.bgCard,
          border: `1px solid ${active ? C.navySoft : C.border}`,
          color: active ? C.navyDark : C.textBody,
          fontWeight: active ? 600 : 400,
        }}
      >
        {children}
      </select>
      <ChevronDown
        className="size-4 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: active ? C.navySoft : C.textMuted }}
      />
    </div>
  )
}
