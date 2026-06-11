import { useMemo } from 'react'
import { CalendarRange, Clock, MapPin, Sparkles, Sun } from 'lucide-react'
import { useProfessorSchedule } from '@/hooks/queries/use-professor-queries'
import type { ProfessorScheduleEntry, DayOfWeek } from '@/types'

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
} as const

type Accent = { color: string; bg: string; tint: string; gradFrom: string; gradTo: string }
// Per-course accents — each course code consistently picks one of these via a
// tiny hash so CCE410 always reads the same colour every time you see it.
const ACCENTS: Accent[] = [
  { color: '#34516e', bg: 'rgba(52, 81, 110, 0.12)',  tint: 'rgba(52, 81, 110, 0.05)',  gradFrom: '#34516e', gradTo: '#4a6987' },
  { color: '#a78462', bg: 'rgba(167, 132, 98, 0.16)', tint: 'rgba(167, 132, 98, 0.06)', gradFrom: '#a78462', gradTo: '#c19f7d' },
  { color: '#778769', bg: 'rgba(119, 135, 105, 0.15)',tint: 'rgba(119, 135, 105, 0.05)',gradFrom: '#778769', gradTo: '#94a585' },
  { color: '#9a6450', bg: 'rgba(154, 100, 80, 0.14)', tint: 'rgba(154, 100, 80, 0.05)', gradFrom: '#9a6450', gradTo: '#b78568' },
]

function accentFor(courseCode: string): Accent {
  const n = courseCode.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return ACCENTS[n % ACCENTS.length] ?? ACCENTS[0]!
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function ProfessorSchedulePage() {
  const { data, isLoading } = useProfessorSchedule()
  const schedule = data?.schedule ?? []
  const semesterLabel = data?.semester ?? 'Current semester'

  const byDay = useMemo(() => {
    const map = new Map<DayOfWeek, ProfessorScheduleEntry[]>()
    DAYS.forEach((d) => map.set(d, []))
    for (const entry of schedule) {
      const list = map.get(entry.day_of_week)
      if (list) list.push(entry)
    }
    for (const [, list] of map) list.sort((a, b) => a.start_time.localeCompare(b.start_time))
    return map
  }, [schedule])

  const today = DAYS[(new Date().getDay() + 6) % 7]
  const todaySessions = today ? (byDay.get(today)?.length ?? 0) : 0
  const totalHours = useMemo(
    () => schedule.reduce((sum, e) => sum + minutesBetween(e.start_time, e.end_time), 0) / 60,
    [schedule],
  )

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-8">
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
            {semesterLabel} · Weekly schedule
          </p>
          <h1 className="font-serif mb-5" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
            Teaching Schedule
          </h1>

          {/* Stat pills */}
          <div className="flex flex-wrap items-center gap-2">
            <StatPill icon={CalendarRange} label={`${schedule.length} ${schedule.length === 1 ? 'session' : 'sessions'} / week`} />
            <StatPill icon={Clock} label={`${totalHours.toFixed(1)}h teaching`} />
            <StatPill
              icon={Sun}
              label={
                todaySessions > 0
                  ? `${todaySessions} today (${today})`
                  : `No classes ${today ?? 'today'}`
              }
              tone={todaySessions > 0 ? 'accent' : 'muted'}
            />
          </div>
        </header>

        {/* Schedule grid */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
            ))}
          </div>
        ) : schedule.length === 0 ? (
          <div
            className="py-16 text-center rounded-2xl"
            style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}
          >
            <Clock className="size-8 mx-auto mb-3" style={{ color: C.navySoft }} />
            <p className="text-sm font-semibold" style={{ color: C.navyDark }}>
              No classes scheduled this semester yet.
            </p>
            <p className="text-xs mt-1" style={{ color: C.textMuted }}>
              Weekly meetings appear here once they're added to a course section.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {DAYS.map((day) => {
              const entries = byDay.get(day) ?? []
              if (entries.length === 0) return null
              return (
                <DaySection
                  key={day}
                  day={day}
                  entries={entries}
                  isToday={day === today}
                />
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Stat pill ───────────────────────────────────────────────────────────────

function StatPill({
  icon: Icon, label, tone = 'normal',
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  tone?: 'normal' | 'accent' | 'muted'
}) {
  const bg = tone === 'accent' ? 'rgba(184, 148, 108, 0.16)' : tone === 'muted' ? C.bgCardSoft : C.bgCard
  const fg = tone === 'accent' ? C.gold : tone === 'muted' ? C.textMuted : C.navyDark
  const border = tone === 'normal' ? C.border : 'transparent'
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
      style={{ backgroundColor: bg, color: fg, border: `1px solid ${border}` }}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}

// ── Day section ─────────────────────────────────────────────────────────────

function DaySection({
  day, entries, isToday,
}: { day: DayOfWeek; entries: ProfessorScheduleEntry[]; isToday: boolean }) {
  return (
    <section
      className="rounded-2xl overflow-hidden"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${isToday ? C.gold : C.border}`,
        boxShadow: isToday ? '0 6px 24px -10px rgba(184, 148, 108, 0.4)' : '0 1px 2px rgba(31,42,56,0.04)',
      }}
    >
      {/* Day header */}
      <div
        className="px-5 py-3 flex items-center justify-between"
        style={{
          background: isToday
            ? `linear-gradient(90deg, rgba(184, 148, 108, 0.16), rgba(184, 148, 108, 0.04))`
            : C.bgCardSoft,
          borderBottom: `1px solid ${isToday ? 'rgba(184, 148, 108, 0.3)' : C.borderSoft}`,
        }}
      >
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-lg" style={{ color: C.navyDark }}>{day}</h2>
          {isToday && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] tracking-[0.2em] uppercase font-semibold"
              style={{ background: `linear-gradient(135deg, ${C.gold}, #d4b08a)`, color: '#ffffff' }}
            >
              <Sparkles className="size-3" />
              Today
            </span>
          )}
        </div>
        <span className="text-[11px]" style={{ color: C.textMuted }}>
          {entries.length} {entries.length === 1 ? 'session' : 'sessions'}
        </span>
      </div>

      {/* Sessions list */}
      <ul>
        {entries.map((entry, i) => {
          const accent = accentFor(entry.course_code)
          const duration = minutesBetween(entry.start_time, entry.end_time)
          return (
            <li
              key={`${day}-${entry.start_time}-${entry.course_code}-${i}`}
              className="px-5 py-4 flex items-center gap-4 transition-colors hover:bg-black/[0.015]"
              style={{ borderBottom: i === entries.length - 1 ? 'none' : `1px solid ${C.borderSoft}` }}
            >
              {/* Time block — gradient using the course's accent */}
              <div
                className="flex flex-col items-center justify-center rounded-xl px-3 py-2.5 shrink-0 text-white"
                style={{
                  background: `linear-gradient(135deg, ${accent.gradFrom}, ${accent.gradTo})`,
                  minWidth: 86,
                  boxShadow: `0 4px 14px -4px ${accent.color}55`,
                }}
              >
                <span className="font-serif text-base leading-none">{formatTime(entry.start_time)}</span>
                <span className="text-[10px] tracking-[0.15em] opacity-80 mt-1">to {formatTime(entry.end_time)}</span>
              </div>

              {/* Course details */}
              <div className="flex-1 min-w-0">
                <p
                  className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-1"
                  style={{ color: accent.color }}
                >
                  {entry.course_code}
                </p>
                <p className="font-serif text-base leading-tight mb-1.5" style={{ color: C.navyDark }}>
                  {entry.course_name}
                </p>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: accent.tint, color: accent.color }}
                >
                  <MapPin className="size-3" />
                  {entry.building ?? 'TBD'}{entry.room ? ` · Room ${entry.room}` : ''}
                </span>
              </div>

              {/* Duration */}
              <div className="hidden sm:block text-right flex-shrink-0">
                <p className="font-serif text-base leading-none" style={{ color: C.navyDark }}>
                  {duration}
                </p>
                <p className="text-[10px] tracking-[0.2em] uppercase mt-1" style={{ color: C.textMuted }}>
                  min
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}

function minutesBetween(start: string, end: string): number {
  const [sh = 0, sm = 0] = start.split(':').map(Number)
  const [eh = 0, em = 0] = end.split(':').map(Number)
  return (eh - sh) * 60 + (em - sm)
}
