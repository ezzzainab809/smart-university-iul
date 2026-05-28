import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CalendarCheck2, CalendarX2, CircleAlert, Clock4, UserCheck } from 'lucide-react'
import {
  useStudentAttendanceForCourse, useStudentAttendanceSummary,
} from '@/hooks/queries/use-attendance-queries'
import type { AttendanceStatus, StudentCourseAttendance } from '@/types'
import { cn } from '@/lib/utils'

const STATUS_THEME: Record<AttendanceStatus, { label: string; cls: string }> = {
  present: { label: 'Present',  cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  absent:  { label: 'Absent',   cls: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' },
  late:    { label: 'Late',     cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  excused: { label: 'Excused',  cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
}

function pctColor(pct: number) {
  if (pct >= 90) return 'text-emerald-600 dark:text-emerald-400'
  if (pct >= 75) return 'text-amber-600 dark:text-amber-400'
  return 'text-red-600 dark:text-red-400'
}

function CircularProgress({ value }: { value: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  const offset = c - (value / 100) * c
  return (
    <svg viewBox="0 0 64 64" className="size-16">
      <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="6" />
      <circle
        cx="32" cy="32" r={r} fill="none"
        stroke="currentColor" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={offset}
        transform="rotate(-90 32 32)"
        className="transition-all duration-500"
      />
      <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">
        {Math.round(value)}%
      </text>
    </svg>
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
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Your attendance percentage per course
          </p>
        </div>

        {isError && (
          <Alert variant="destructive">
            <CircleAlert className="size-4" />
            <AlertTitle>Couldn't load attendance</AlertTitle>
            <AlertDescription>{(error as Error)?.message ?? 'Unknown error.'}</AlertDescription>
          </Alert>
        )}

        {/* Top summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard icon={UserCheck} label="Overall attendance" value={`${Math.round(overallPct)}%`} accentClass={pctColor(overallPct)} loading={isLoading} />
          <SummaryCard icon={CalendarCheck2} label="Sessions attended" value={isLoading ? '' : `${totals.present}`} loading={isLoading} />
          <SummaryCard icon={CalendarX2} label="Sessions missed" value={isLoading ? '' : `${totals.absent}`} loading={isLoading} accentClass={totals.absent > 0 ? 'text-red-600 dark:text-red-400' : undefined} />
        </div>

        {/* Per-course cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
        ) : summary.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p className="font-medium text-foreground">No attendance recorded yet</p>
              <p className="text-sm mt-1">Once your professors mark attendance, it'll show up here.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.map((c) => (
              <CourseAttendanceCard
                key={c.course_id}
                course={c}
                expanded={openCourseId === c.course_id}
                onToggle={() =>
                  setOpenCourseId((prev) => (prev === c.course_id ? null : c.course_id))
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SummaryCard({
  icon: Icon, label, value, loading, accentClass,
}: {
  icon: typeof UserCheck; label: string; value: string; loading?: boolean; accentClass?: string
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </div>
        {loading ? (
          <Skeleton className="h-7 w-20 mt-2" />
        ) : (
          <div className={cn('text-3xl font-semibold mt-1 tabular-nums', accentClass ?? 'text-foreground')}>
            {value}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function CourseAttendanceCard({
  course, expanded, onToggle,
}: { course: StudentCourseAttendance; expanded: boolean; onToggle: () => void }) {
  const detail = useStudentAttendanceForCourse(expanded ? course.course_id : null)
  return (
    <Card>
      <button
        onClick={onToggle}
        className="w-full text-left p-4 flex items-center gap-4"
      >
        <div className={cn('flex-shrink-0', pctColor(course.attendance_pct))}>
          <CircularProgress value={course.attendance_pct} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-sm font-semibold">{course.course_code}</span>
            <span className="truncate font-medium">{course.course_name}</span>
          </div>
          <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><CalendarCheck2 className="size-3" /> {course.present} present</span>
            <span className="inline-flex items-center gap-1"><CalendarX2 className="size-3" /> {course.absent} absent</span>
            {course.late > 0 && <span className="inline-flex items-center gap-1"><Clock4 className="size-3" /> {course.late} late</span>}
            {course.excused > 0 && <span>· {course.excused} excused</span>}
            <span>· {course.total_sessions} sessions</span>
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border px-4 py-3">
          {detail.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : detail.data && detail.data.sessions.length > 0 ? (
            <ul className="space-y-1.5 max-h-64 overflow-y-auto">
              {detail.data.sessions.map((s) => (
                <li
                  key={s.session_date}
                  className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0"
                >
                  <span className="tabular-nums text-muted-foreground">{s.session_date}</span>
                  <Badge variant="secondary" className={cn('text-[10px]', STATUS_THEME[s.status].cls)}>
                    {STATUS_THEME[s.status].label}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground py-3 text-center">
              No sessions recorded yet for this course.
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
