import { useState, useMemo } from 'react'
import { useSchedule, useCourses } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Clock, MapPin, CalendarX2, CalendarDays } from 'lucide-react'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const HOURS = Array.from({ length: 10 }, (_, i) => `${String(i + 8).padStart(2, '0')}:00`)

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'

// Courses are colour-coded from the shared IUL accent palette (navy/gold/sage/
// clay) instead of random rainbow colours — cohesive with the rest of the app
// and theme-aware via CSS vars.
const ACCENTS = ['var(--iul-gold)', '#3f7355', '#4d6b80', '#b06848', '#5b7da3']
const tint = (accent: string, pct = 16) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const courseColorMap: Record<string, string> = {}
let colorIndex = 0
function getCourseAccent(code: string) {
  if (!courseColorMap[code]) {
    courseColorMap[code] = ACCENTS[colorIndex % ACCENTS.length]!
    colorIndex++
  }
  return courseColorMap[code]!
}

// Short labels used as a decorative second line under each weekday header.
const DAY_ABBR: Record<string, string> = {
  Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI',
}

function timeToMinutes(t: string) {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

// Trim "10:00:00" → "10:00" for display.
function fmtTime(t: string) {
  const [h, m] = t.split(':')
  return `${h}:${m}`
}

// Sort key so "Fall 2027" > "Spring 2026" > "Fall 2025" (most recent first).
const TERM_ORDER: Record<string, number> = { Spring: 0, Summer: 1, Fall: 2 }
function semesterKey(name: string) {
  const [term, year] = name.split(' ')
  return (Number(year) || 0) * 10 + (TERM_ORDER[term ?? ''] ?? 0)
}

const CELL_HEIGHT = 60

export default function SchedulePage() {
  // Build the semester list from the student's actual enrollments instead of a
  // hardcoded list — otherwise a course registered for e.g. Fall 2027 can never
  // be selected (and so never shows on the timetable).
  const { data: courses = [] } = useCourses()

  const semesters = useMemo(() => {
    const set = new Set(courses.map((c) => c.semester).filter(Boolean))
    return Array.from(set).sort((a, b) => semesterKey(b) - semesterKey(a))
  }, [courses])

  // Default to the semester the student is currently enrolled in, falling back
  // to the most recent semester that has any courses.
  const defaultSemester = useMemo(() => {
    const enrolled = courses.find((c) => c.status === 'enrolled')
    return enrolled?.semester ?? semesters[0] ?? 'Spring 2026'
  }, [courses, semesters])

  const [picked, setPicked] = useState<string | null>(null)
  const semester = picked ?? defaultSemester
  const { data: schedule = [], isLoading } = useSchedule(semester)

  const byDay: Record<string, typeof schedule> = {}
  DAYS.forEach((d) => (byDay[d] = []))
  schedule.forEach((s) => { if (byDay[s.day]) byDay[s.day]!.push(s) })

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Weekly Timetable
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              My <span className="italic" style={{ color: GOLD }}>Schedule</span>
            </h1>
          </div>
          <div className="relative">
            <CalendarDays className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: TEXT_MUTED }} />
            <select
              value={semester}
              onChange={(e) => setPicked(e.target.value)}
              className="text-[13px] rounded-lg pl-8 pr-3 py-2 appearance-none cursor-pointer focus:outline-none"
              style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
            >
              {(semesters.length ? semesters : [semester]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </div>
        ) : schedule.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-xl border border-border bg-card py-16 px-6"
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: 'var(--iul-bg-card-soft)' }}>
              <CalendarX2 className="size-6" style={{ color: 'var(--iul-navy-soft)' }} />
            </div>
            <p className="text-sm font-semibold text-foreground">No classes scheduled for {semester}</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              You have no enrolled courses with fixed weekly class times this semester. Courses such as
              Final Year Project may not have a recurring timetable slot.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile list view */}
            <div className="md:hidden space-y-3">
              {DAYS.map((day) => (
                <div key={day} className="rounded-xl overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
                  <div className="py-2.5 px-4 flex items-center justify-between" style={{ backgroundColor: CARD_SOFT, borderBottom: `1px solid ${BORDER}` }}>
                    <p className="text-sm font-semibold flex items-center gap-2" style={{ color: NAVY_DARK }}>
                      <span className="text-[9px] tracking-[0.16em] font-bold px-1.5 py-0.5 rounded" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>{DAY_ABBR[day]}</span>
                      {day}
                    </p>
                    {byDay[day]!.length > 0 && (
                      <span className="text-[10px]" style={{ color: TEXT_MUTED }}>
                        {byDay[day]!.length} class{byDay[day]!.length > 1 ? 'es' : ''}
                      </span>
                    )}
                  </div>
                  <div>
                    {byDay[day]!.length === 0 ? (
                      <p className="px-4 py-3 text-sm" style={{ color: TEXT_MUTED }}>No classes</p>
                    ) : (
                      byDay[day]!.map((s) => {
                        const accent = getCourseAccent(s.course_code ?? '')
                        return (
                          <div key={s.id} className="px-4 py-3 border-l-4" style={{ borderColor: accent, backgroundColor: tint(accent, 8) }}>
                            <p className="text-sm font-bold font-mono" style={{ color: accent }}>{s.course_code}</p>
                            <p className="text-sm font-serif" style={{ color: NAVY_DARK }}>{s.course_name}</p>
                            <div className="flex gap-4 mt-1 text-xs" style={{ color: TEXT_MUTED }}>
                              <span className="flex items-center gap-1"><Clock className="size-3" />{fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
                              {s.room && <span className="flex items-center gap-1"><MapPin className="size-3" />Room {s.room}</span>}
                            </div>
                            {s.instructor && <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>{s.instructor}</p>}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop grid view */}
            <div className="hidden md:block rounded-xl overflow-hidden overflow-x-auto" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.05)' }}>
              <div className="min-w-[800px]">
                {/* Day header */}
                <div className="relative grid" style={{ gridTemplateColumns: '72px repeat(5, 1fr)', backgroundColor: CARD_SOFT, borderBottom: `1px solid ${BORDER}` }}>
                  {/* Gold accent line along the bottom of the header */}
                  <span className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${tint(GOLD, 60)}, transparent)` }} />
                  <div className="flex items-center justify-center py-3.5" style={{ borderRight: `1px solid ${BORDER}` }}>
                    <Clock className="size-4" style={{ color: NAVY_SOFT }} />
                  </div>
                  {DAYS.map((d) => (
                    <div key={d} className="px-3 py-3 text-center" style={{ borderRight: `1px solid ${BORDER}` }}>
                      <p className="text-[13px] font-serif font-semibold" style={{ color: NAVY_DARK }}>{d}</p>
                      <p className="text-[9px] tracking-[0.24em] font-bold mt-0.5" style={{ color: GOLD }}>{DAY_ABBR[d]}</p>
                    </div>
                  ))}
                </div>

                <div className="relative" style={{ gridTemplateColumns: '72px repeat(5, 1fr)' }}>
                  {/* Grid background */}
                  <div className="absolute inset-0 grid" style={{ gridTemplateColumns: '72px repeat(5, 1fr)' }}>
                    <div style={{ borderRight: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
                      {HOURS.map((h) => (
                        <div key={h} className="px-2 flex items-start pt-1" style={{ height: `${CELL_HEIGHT}px`, borderBottom: `1px solid color-mix(in srgb, ${BORDER} 55%, transparent)` }}>
                          <span className="text-[11px] font-semibold" style={{ color: NAVY_SOFT }}>{h}</span>
                        </div>
                      ))}
                    </div>
                    {DAYS.map((d, i) => (
                      <div key={d} style={{ borderRight: `1px solid ${BORDER}`, backgroundColor: i % 2 === 1 ? 'color-mix(in srgb, var(--iul-acc-gold) 4%, transparent)' : 'transparent' }}>
                        {HOURS.map((h) => (
                          <div key={h} style={{ height: `${CELL_HEIGHT}px`, borderBottom: `1px solid color-mix(in srgb, ${BORDER} 55%, transparent)` }} />
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* Class blocks */}
                  <div className="relative" style={{ height: `${HOURS.length * CELL_HEIGHT}px` }}>
                    {schedule.map((s) => {
                      const dayIndex = DAYS.indexOf(s.day)
                      if (dayIndex < 0) return null
                      const startMin = timeToMinutes(s.start_time) - 8 * 60
                      const endMin = timeToMinutes(s.end_time) - 8 * 60
                      const top = (startMin / 60) * CELL_HEIGHT
                      const height = ((endMin - startMin) / 60) * CELL_HEIGHT - 4
                      const accent = getCourseAccent(s.course_code ?? '')

                      return (
                        <div
                          key={s.id}
                          className="group absolute rounded-lg px-2.5 py-1.5 text-xs overflow-hidden transition-all hover:scale-[1.02] hover:z-10"
                          style={{
                            top: `${top}px`,
                            height: `${height}px`,
                            left: `calc(72px + ${dayIndex} * (calc(100% - 72px) / 5) + 3px)`,
                            width: `calc((100% - 72px) / 5 - 6px)`,
                            background: `linear-gradient(135deg, ${tint(accent, 20)}, ${tint(accent, 10)})`,
                            borderLeft: `3px solid ${accent}`,
                            boxShadow: '0 2px 10px -5px rgba(31,42,56,0.25)',
                          }}
                        >
                          <p className="font-bold font-mono truncate flex items-center gap-1.5" style={{ color: accent }}>
                            <span className="size-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: accent }} />
                            {s.course_code}
                          </p>
                          <p className="truncate font-serif" style={{ color: NAVY_DARK }}>{s.course_name}</p>
                          <p className="truncate mt-0.5" style={{ color: TEXT_MUTED }}>{fmtTime(s.start_time)}–{fmtTime(s.end_time)}</p>
                          {s.room && <p className="truncate flex items-center gap-1" style={{ color: TEXT_MUTED }}><MapPin className="size-3" />Room {s.room}</p>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
