import { useMemo, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { CalendarCheck2, CalendarX2, CircleAlert, Clock4, UserCheck, ChevronDown } from 'lucide-react'
import {
  useStudentAttendanceForCourse, useStudentAttendanceSummary,
} from '@/hooks/queries/use-attendance-queries'
import type { AttendanceStatus, StudentCourseAttendance } from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const STEEL = '#4d6b80'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const STATUS_THEME: Record<AttendanceStatus, { label: string; accent: string }> = {
  present: { label: 'Present', accent: GREEN },
  absent: { label: 'Absent', accent: RED },
  late: { label: 'Late', accent: GOLD },
  excused: { label: 'Excused', accent: STEEL },
}

function pctTier(pct: number): string {
  if (pct >= 90) return GREEN
  if (pct >= 75) return GOLD
  return RED
}

function CircularProgress({ value, color }: { value: number; color: string }) {
  const r = 26
  const c = 2 * Math.PI * r
  const offset = c - (value / 100) * c
  return (
    <svg viewBox="0 0 64 64" className="size-16">
      <circle cx="32" cy="32" r={r} fill="none" stroke={CARD_SOFT} strokeWidth="6" />
      <circle
        cx="32" cy="32" r={r} fill="none"
        stroke={color} strokeWidth="6" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={offset}
        transform="rotate(-90 32 32)"
        className="transition-all duration-700"
      />
      <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill={color} className="font-serif">
        {Math.round(value)}%
      </text>
    </svg>
  )
}

function StatChip({ icon: Icon, label, accent }: { icon: React.ComponentType<{ className?: string }>; label: string; accent: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md" style={{ backgroundColor: tint(accent, 12), color: accent }}>
      <Icon className="size-3" />{label}
    </span>
  )
}

export default function StudentAttendancePage() {
  const { data: summary = [], isLoading, isError, error } = useStudentAttendanceSummary()
  const [openCourseId, setOpenCourseId] = useState<number | null>(null)

  const totals = useMemo(() => {
    return summary.reduce(
      (acc, c) => {
        acc.total += c.total_sessions
        acc.present += c.present + c.late
        acc.absent += c.absent
        return acc
      },
      { total: 0, present: 0, absent: 0 },
    )
  }, [summary])
  const overallPct = totals.total > 0 ? (totals.present / totals.total) * 100 : 100

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div>
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Class Presence
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            <span className="italic" style={{ color: GOLD }}>Attendance</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Your attendance percentage per course</p>
        </div>

        {isError && (
          <div className="rounded-xl p-4 flex items-start gap-2.5" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 40)}` }}>
            <CircleAlert className="size-4 mt-0.5 flex-shrink-0" style={{ color: RED }} />
            <div className="text-sm" style={{ color: NAVY_DARK }}>
              <p className="font-semibold">Couldn't load attendance</p>
              <p style={{ color: TEXT_MUTED }}>{(error as Error)?.message ?? 'Unknown error.'}</p>
            </div>
          </div>
        )}

        {/* Top summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SummaryTile icon={UserCheck} label="Overall Attendance" value={`${Math.round(overallPct)}%`} accent={pctTier(overallPct)} loading={isLoading} />
          <SummaryTile icon={CalendarCheck2} label="Sessions Attended" value={isLoading ? '' : `${totals.present}`} accent={GREEN} loading={isLoading} />
          <SummaryTile icon={CalendarX2} label="Sessions Missed" value={isLoading ? '' : `${totals.absent}`} accent={totals.absent > 0 ? RED : NAVY_SOFT} loading={isLoading} />
        </div>

        {/* Per-course cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
          </div>
        ) : summary.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <UserCheck className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No attendance recorded yet</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Once your professors mark attendance, it'll show up here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.map((c) => (
              <CourseAttendanceCard
                key={c.course_id}
                course={c}
                expanded={openCourseId === c.course_id}
                onToggle={() => setOpenCourseId((prev) => (prev === c.course_id ? null : c.course_id))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryTile({
  icon: Icon, label, value, loading, accent,
}: {
  icon: typeof UserCheck; label: string; value: string; loading?: boolean; accent: string
}) {
  return (
    <div className="relative rounded-2xl p-4 overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
      <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] font-semibold" style={{ color: TEXT_MUTED }}>
        <div className="size-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: tint(accent, 16), color: accent }}>
          <Icon className="size-3.5" />
        </div>
        {label}
      </div>
      {loading ? (
        <Skeleton className="h-9 w-20 mt-2" />
      ) : (
        <div className="text-3xl font-serif mt-2 tabular-nums" style={{ color: accent }}>{value}</div>
      )}
    </div>
  )
}

function CourseAttendanceCard({
  course, expanded, onToggle,
}: { course: StudentCourseAttendance; expanded: boolean; onToggle: () => void }) {
  const detail = useStudentAttendanceForCourse(expanded ? course.course_id : null)
  const tier = pctTier(course.attendance_pct)
  return (
    <div
      className="relative rounded-2xl overflow-hidden transition-shadow"
      style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
    >
      <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${tier}, ${tint(tier, 60)})` }} />
      <button onClick={onToggle} className="w-full text-left p-4 pl-5 flex items-center gap-4">
        <div className="flex-shrink-0">
          <CircularProgress value={course.attendance_pct} color={tier} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-sm font-bold" style={{ color: NAVY }}>{course.course_code}</span>
            <span className="truncate font-serif" style={{ color: NAVY_DARK }}>{course.course_name}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <StatChip icon={CalendarCheck2} label={`${course.present} present`} accent={GREEN} />
            <StatChip icon={CalendarX2} label={`${course.absent} absent`} accent={course.absent > 0 ? RED : NAVY_SOFT} />
            {course.late > 0 && <StatChip icon={Clock4} label={`${course.late} late`} accent={GOLD} />}
            <span className="inline-flex items-center text-[11px] px-2 py-1 rounded-md" style={{ backgroundColor: CARD_SOFT, color: TEXT_MUTED, border: `1px solid ${BORDER}` }}>
              {course.total_sessions} sessions
            </span>
          </div>
        </div>
        <ChevronDown className="size-4 flex-shrink-0 transition-transform" style={{ color: TEXT_MUTED, transform: expanded ? 'rotate(180deg)' : undefined }} />
      </button>

      {expanded && (
        <div className="px-5 py-3" style={{ borderTop: `1px solid ${BORDER}` }}>
          {detail.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : detail.data && detail.data.sessions.length > 0 ? (
            <ul className="space-y-1 max-h-64 overflow-y-auto">
              {detail.data.sessions.map((s) => {
                const st = STATUS_THEME[s.status]
                return (
                  <li key={s.session_date} className="flex items-center justify-between text-sm py-1.5" style={{ borderBottom: `1px solid ${BORDER}` }}>
                    <span className="tabular-nums" style={{ color: TEXT_MUTED }}>{s.session_date}</span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: st.accent, backgroundColor: tint(st.accent, 16) }}>
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: st.accent }} />
                      {st.label}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm py-3 text-center" style={{ color: TEXT_MUTED }}>No sessions recorded yet for this course.</p>
          )}
        </div>
      )}
    </div>
  )
}
