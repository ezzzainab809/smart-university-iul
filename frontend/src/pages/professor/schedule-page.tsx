import { useMemo } from 'react'
import { Clock, MapPin } from 'lucide-react'
import { useProfessorSchedule } from '@/hooks/queries/use-professor-queries'
import type { ProfessorScheduleEntry, DayOfWeek, SemesterType } from '@/types'

const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const CURRENT_SEMESTER: SemesterType = 'Spring'

export default function ProfessorSchedulePage() {
  const { data: schedule = [], isLoading } = useProfessorSchedule(CURRENT_SEMESTER)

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
  const totalHours = useMemo(
    () => schedule.reduce((sum, e) => sum + minutesBetween(e.start_time, e.end_time), 0) / 60,
    [schedule],
  )

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
          {CURRENT_SEMESTER} Semester
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
          Teaching Schedule
        </h1>
        <p style={{ color: TEXT_BODY }}>
          Your weekly class schedule. {isLoading ? 'Loading…' : `${schedule.length} sessions · ${totalHours.toFixed(1)} hours per week`}
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading schedule…</p>
      ) : schedule.length === 0 ? (
        <div
          className="py-16 text-center rounded-sm"
          style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}
        >
          <Clock className="size-8 mx-auto mb-3" style={{ color: IUL_ACCENT_DARK }} />
          <p className="text-sm" style={{ color: TEXT_BODY }}>
            No classes scheduled for this semester yet.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {DAYS.map((day) => {
            const entries = byDay.get(day) ?? []
            if (entries.length === 0) return null
            const isToday = day === today

            return (
              <section
                key={day}
                className="rounded-sm overflow-hidden"
                style={{
                  backgroundColor: '#ffffff',
                  border: `1px solid ${isToday ? IUL_SAND : BORDER}`,
                  boxShadow: isToday ? '0 4px 24px -8px rgba(47,61,77,0.08)' : 'none',
                }}
              >
                <div
                  className="px-6 py-3 flex items-center justify-between"
                  style={{
                    backgroundColor: isToday ? BG_CREAM : 'rgba(240,234,217,0.4)',
                    borderBottom: `1px solid ${isToday ? IUL_SAND : BORDER}`,
                  }}
                >
                  <h2 className="font-serif text-lg" style={{ color: IUL_NAVY_DARK }}>
                    {day}
                  </h2>
                  <div className="flex items-center gap-3">
                    {isToday && (
                      <span
                        className="text-[10px] tracking-[0.2em] uppercase font-semibold px-2 py-0.5 rounded-sm"
                        style={{ backgroundColor: '#2f3d4d', color: IUL_SAND }}
                      >
                        Today
                      </span>
                    )}
                    <span className="text-xs" style={{ color: TEXT_MUTED }}>
                      {entries.length} {entries.length === 1 ? 'session' : 'sessions'}
                    </span>
                  </div>
                </div>
                <ul className="divide-y" style={{ borderColor: BORDER }}>
                  {entries.map((entry, i) => (
                    <li key={`${day}-${entry.start_time}-${entry.course_code}-${i}`} className="px-6 py-4 flex items-center gap-5">
                      <div
                        className="flex flex-col items-center justify-center rounded-sm px-3 py-2 shrink-0"
                        style={{ backgroundColor: BG_CREAM, border: `1px solid ${IUL_SAND}`, minWidth: 86 }}
                      >
                        <span className="font-serif text-sm" style={{ color: IUL_NAVY_DARK }}>
                          {formatTime(entry.start_time)}
                        </span>
                        <span className="text-[10px] tracking-[0.2em]" style={{ color: IUL_ACCENT_DARK }}>
                          to {formatTime(entry.end_time)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
                          {entry.course_code}
                        </p>
                        <p className="font-serif text-base mb-1" style={{ color: IUL_NAVY_DARK }}>
                          {entry.course_name}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs" style={{ color: TEXT_MUTED }}>
                          <MapPin className="size-3" />
                          {entry.building ?? 'TBD'} {entry.room ? `· Room ${entry.room}` : ''}
                        </p>
                      </div>
                      <div className="hidden sm:block text-right">
                        <p className="text-xs" style={{ color: TEXT_MUTED }}>
                          {minutesBetween(entry.start_time, entry.end_time)} min
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function formatTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}

function minutesBetween(start: string, end: string): number {
  const [sh = 0, sm = 0] = start.split(':').map(Number)
  const [eh = 0, em = 0] = end.split(':').map(Number)
  return (eh - sh) * 60 + (em - sm)
}
