import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar, MapPin, Clock, Search, X, Users as UsersIcon, Building2, CalendarDays, GraduationCap,
  ChevronDown,
} from 'lucide-react'
import { useFacultySchedule } from '@/hooks/queries/use_dean_queries'
import type { DeanScheduleEntry } from '@/types'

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

const DAY_PILLS: { value: DayFilter; label: string }[] = [
  { value: 'all',       label: 'All week' },
  { value: 'Monday',    label: 'Mon' },
  { value: 'Tuesday',   label: 'Tue' },
  { value: 'Wednesday', label: 'Wed' },
  { value: 'Thursday',  label: 'Thu' },
  { value: 'Friday',    label: 'Fri' },
  { value: 'Saturday',  label: 'Sat' },
]

function fmtTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}
function accentFor(key: string): Accent {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  return ACCENTS[Math.abs(h) % ACCENTS.length]!
}

export default function DeanSchedulePage() {
  const { data, isLoading } = useFacultySchedule()
  const entries = data?.schedule ?? []

  const [day, setDay]       = useState<DayFilter>('all')
  const [deptCode, setDept] = useState<string | 'all'>('all')
  const [profId, setProf]   = useState<number | 'all'>('all')
  const [query, setQuery]   = useState('')

  const departments = useMemo(() => {
    const s = new Set<string>()
    for (const e of entries) s.add(e.department_code)
    return [...s].sort()
  }, [entries])

  const professors = useMemo(() => {
    const m = new Map<number, string>()
    for (const e of entries) if (e.instructor_id && e.instructor_name) m.set(e.instructor_id, e.instructor_name)
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [entries])

  const byDay = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = entries.filter((e) => {
      if (day !== 'all' && e.day_of_week !== day) return false
      if (deptCode !== 'all' && e.department_code !== deptCode) return false
      if (profId !== 'all' && e.instructor_id !== profId) return false
      if (q) {
        const hay = `${e.course_code} ${e.course_name} ${e.room ?? ''} ${e.instructor_name ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    const g: Record<string, DeanScheduleEntry[]> = {}
    for (const e of filtered) (g[e.day_of_week] ??= []).push(e)
    for (const k of Object.keys(g)) g[k]!.sort((a, b) => a.start_time.localeCompare(b.start_time))
    return g
  }, [entries, day, deptCode, profId, query])

  const visibleDays = DAYS.filter((d) => (byDay[d]?.length ?? 0) > 0)
  const totalShown = visibleDays.reduce((s, d) => s + (byDay[d]?.length ?? 0), 0)

  const activeDaysAll = useMemo(() => {
    const s = new Set<string>()
    for (const e of entries) s.add(e.day_of_week)
    return s.size
  }, [entries])

  // count of classes per day across all filters-independent entries (for pill badges)
  const countByDay = useMemo(() => {
    const q = query.trim().toLowerCase()
    const m: Record<string, number> = {}
    for (const e of entries) {
      if (deptCode !== 'all' && e.department_code !== deptCode) continue
      if (profId !== 'all' && e.instructor_id !== profId) continue
      if (q) {
        const hay = `${e.course_code} ${e.course_name} ${e.room ?? ''} ${e.instructor_name ?? ''}`.toLowerCase()
        if (!hay.includes(q)) continue
      }
      m[e.day_of_week] = (m[e.day_of_week] ?? 0) + 1
    }
    return m
  }, [entries, deptCode, profId, query])

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Faculty Schedule
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Weekly view
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : (
              <>{totalShown} class{totalShown === 1 ? '' : 'es'}{data?.semester && <> · {data.semester}</>}</>
            )}
          </p>
        </header>

        {/* Summary band */}
        {!isLoading && entries.length > 0 && (
          <div
            className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-2xl overflow-hidden mb-8"
            style={{ backgroundColor: C.border, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -10px rgba(31,42,56,0.12)' }}
          >
            <SummaryStat icon={Calendar}      label="Classes"     value={entries.length}      accent={ACCENTS[0]!} />
            <SummaryStat icon={CalendarDays}   label="Active days" value={activeDaysAll}       accent={ACCENTS[2]!} />
            <SummaryStat icon={Building2}      label="Departments" value={departments.length}  accent={ACCENTS[1]!} />
            <SummaryStat icon={GraduationCap}  label="Instructors" value={professors.length}   accent={ACCENTS[3]!} />
          </div>
        )}

        {/* Control toolbar */}
        <section
          className="mb-8 rounded-2xl p-4 md:p-5"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -10px rgba(31,42,56,0.1)' }}
        >
          {/* Segmented day track */}
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 p-1.5 rounded-2xl mb-4" style={{ backgroundColor: C.bgCardSoft }}>
            {DAY_PILLS.map((p) => {
              const active = day === p.value
              const n = p.value === 'all'
                ? Object.values(countByDay).reduce((a, b) => a + b, 0)
                : (countByDay[p.value] ?? 0)
              return (
                <button key={p.value} onClick={() => setDay(p.value)}
                  className="group flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] tracking-[0.12em] uppercase font-semibold transition-all"
                  style={{
                    background: active ? `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` : 'transparent',
                    color: active ? '#fff' : C.textBody,
                    boxShadow: active ? '0 6px 16px -8px rgba(31,42,56,0.55)' : 'none',
                  }}
                  onMouseEnter={(ev) => { if (!active) ev.currentTarget.style.backgroundColor = '#fff' }}
                  onMouseLeave={(ev) => { if (!active) ev.currentTarget.style.backgroundColor = 'transparent' }}
                >
                  {p.label}
                  {n > 0 && (
                    <span
                      className="text-[9px] font-bold min-w-[16px] text-center px-1 py-0.5 rounded-full leading-none"
                      style={{
                        backgroundColor: active ? 'rgba(255,255,255,0.22)' : C.bgCard,
                        color: active ? '#fff' : C.goldDark,
                      }}
                    >
                      {n}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Search + filters */}
          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search code, name, or room…"
                className="w-full rounded-xl pl-10 pr-9 py-2.5 text-sm outline-none transition-colors focus:bg-white"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody }}/>
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full transition-colors hover:bg-black/5">
                  <X className="size-3.5" style={{ color: C.textMuted }} />
                </button>
              )}
            </div>

            <FilterSelect
              icon={Building2}
              value={deptCode}
              onChange={(v) => setDept(v as 'all' | string)}
              active={deptCode !== 'all'}
            >
              <option value="all">All depts</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </FilterSelect>

            <FilterSelect
              icon={UsersIcon}
              value={String(profId)}
              onChange={(v) => setProf(v === 'all' ? 'all' : Number(v))}
              active={profId !== 'all'}
              maxWidth={220}
            >
              <option value="all">All professors</option>
              {professors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </FilterSelect>
          </div>
        </section>

        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[140px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : visibleDays.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}>
            <Calendar className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {entries.length === 0 ? 'No schedule for the current semester yet.' : 'No classes match the current filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {visibleDays.map((d) => (
              <section key={d}>
                {/* Lightweight day header */}
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="size-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
                  >
                    <span className="text-[9px] tracking-[0.12em] uppercase font-bold" style={{ color: '#fff' }}>
                      {d.slice(0, 3)}
                    </span>
                  </div>
                  <h2 className="font-serif" style={{ fontSize: '1.25rem', lineHeight: 1.1, color: C.navyDark }}>{d}</h2>
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{ color: C.goldDark, backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }}
                  >
                    {byDay[d]!.length} class{byDay[d]!.length === 1 ? '' : 'es'}
                  </span>
                  <span className="h-px flex-1" style={{ backgroundColor: C.border }} />
                </div>

                <div className="space-y-3">
                  {byDay[d]!.map((e) => {
                    const accent = accentFor(e.instructor_name ?? e.course_code)
                    return (
                      <Link key={e.schedule_id} to={`/departments/${e.department_id}`}
                        className="group relative flex items-stretch rounded-2xl overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg"
                        style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -10px rgba(31,42,56,0.1)' }}>
                        {/* Time rail */}
                        <div
                          className="flex flex-col items-center justify-center px-4 py-4 flex-shrink-0 w-[92px] gap-1"
                          style={{ backgroundColor: accent.tint, borderRight: `1px solid ${accent.bg}` }}
                        >
                          <Clock className="size-3.5 mb-0.5" style={{ color: accent.color }} />
                          <span className="text-[14px] font-bold leading-none" style={{ color: accent.color }}>
                            {fmtTime(e.start_time)}
                          </span>
                          <span className="block h-3 w-px" style={{ backgroundColor: accent.bg }} />
                          <span className="text-[11px] font-medium leading-none" style={{ color: C.textMuted }}>
                            {fmtTime(e.end_time)}
                          </span>
                        </div>

                        {/* Body */}
                        <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-2 flex-wrap mb-1">
                              <p className="font-serif text-[16px]" style={{ color: C.navyDark, lineHeight: 1.1 }}>
                                {e.course_code}
                              </p>
                              <span className="text-[9px] tracking-[0.18em] uppercase font-semibold px-1.5 py-0.5 rounded"
                                style={{ color: C.navyDark, backgroundColor: ACCENTS[1]!.bg }}>
                                {e.department_code}
                              </span>
                              <span className="text-[9px] tracking-[0.18em] uppercase font-semibold px-1.5 py-0.5 rounded"
                                style={{ color: C.navyDark, backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }}>
                                Sec {e.section_code}
                              </span>
                            </div>
                            <p className="text-[13px] truncate" style={{ color: C.textBody }}>{e.course_name}</p>
                          </div>

                          {/* Meta chips, right-aligned on wide screens */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:justify-end sm:flex-shrink-0">
                            {e.instructor_name ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                                style={{ color: C.textBody, backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}>
                                <UsersIcon className="size-3.5" style={{ color: C.navySoft }} />{e.instructor_name}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg italic"
                                style={{ color: C.textMuted, backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}>
                                <UsersIcon className="size-3.5" />No instructor
                              </span>
                            )}
                            {(e.room || e.building) && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
                                style={{ color: C.textBody, backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}>
                                <MapPin className="size-3.5" style={{ color: C.gold }} />{[e.building, e.room].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Hover accent edge */}
                        <span aria-hidden className="absolute right-0 top-0 bottom-0 w-1 opacity-0 transition-opacity group-hover:opacity-100" style={{ backgroundColor: accent.color }} />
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

function FilterSelect({
  icon: Icon, value, onChange, active, maxWidth, children,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  value: string
  onChange: (v: string) => void
  active: boolean
  maxWidth?: number
  children: React.ReactNode
}) {
  return (
    <div className="relative" style={{ maxWidth }}>
      <Icon
        className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: active ? C.navySoft : C.textMuted }}
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none w-full rounded-xl pl-9 pr-9 py-2.5 text-sm outline-none cursor-pointer transition-colors"
        style={{
          backgroundColor: active ? ACCENTS[0]!.bg : C.bgCardSoft,
          border: `1px solid ${active ? ACCENTS[0]!.color : C.border}`,
          color: active ? C.navyDark : C.textBody,
          fontWeight: active ? 600 : 400,
        }}
      >
        {children}
      </select>
      <ChevronDown
        className="size-4 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: active ? C.navySoft : C.textMuted }}
      />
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
