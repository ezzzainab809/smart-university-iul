import { useState } from 'react'
import { useSchedule } from '@/hooks/queries/use-student-queries'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Clock, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const HOURS = Array.from({ length: 10 }, (_, i) => `${String(i + 8).padStart(2, '0')}:00`)

const COLORS = [
  { bg: 'bg-blue-100 dark:bg-blue-900/40', border: 'border-blue-400 dark:border-blue-500', text: 'text-blue-800 dark:text-blue-300' },
  { bg: 'bg-green-100 dark:bg-green-900/40', border: 'border-green-400 dark:border-green-500', text: 'text-green-800 dark:text-green-300' },
  { bg: 'bg-purple-100 dark:bg-purple-900/40', border: 'border-purple-400 dark:border-purple-500', text: 'text-purple-800 dark:text-purple-300' },
  { bg: 'bg-orange-100 dark:bg-orange-900/40', border: 'border-orange-400 dark:border-orange-500', text: 'text-orange-800 dark:text-orange-300' },
  { bg: 'bg-pink-100 dark:bg-pink-900/40', border: 'border-pink-400 dark:border-pink-500', text: 'text-pink-800 dark:text-pink-300' },
]

const courseColorMap: Record<string, typeof COLORS[number]> = {}
let colorIndex = 0
function getCourseColor(code: string) {
  if (!courseColorMap[code]) {
    courseColorMap[code] = COLORS[colorIndex % COLORS.length]!
    colorIndex++
  }
  return courseColorMap[code]!
}

function timeToMinutes(t: string) {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

const CELL_HEIGHT = 60

export default function SchedulePage() {
  const [semester, setSemester] = useState('Spring 2026')
  const { data: schedule = [], isLoading } = useSchedule(semester)

  const byDay: Record<string, typeof schedule> = {}
  DAYS.forEach((d) => (byDay[d] = []))
  schedule.forEach((s) => { if (byDay[s.day]) byDay[s.day]!.push(s) })

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Schedule</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Weekly timetable</p>
          </div>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="text-sm border border-input rounded-lg px-3 py-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option>Spring 2026</option>
            <option>Fall 2025</option>
          </select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </div>
        ) : (
          <>
            {/* Mobile list view */}
            <div className="md:hidden space-y-3">
              {DAYS.map((day) => (
                <Card key={day}>
                  <CardHeader className="py-2.5 px-4 bg-primary/5">
                    <CardTitle className="text-sm text-primary">{day}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {byDay[day]!.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-muted-foreground">No classes</p>
                    ) : (
                      byDay[day]!.map((s) => {
                        const color = getCourseColor(s.course_code ?? '')
                        return (
                          <div key={s.id} className={cn('px-4 py-3 border-l-4', color.border)}>
                            <p className={cn('text-sm font-semibold', color.text)}>{s.course_code}</p>
                            <p className="text-sm text-foreground">{s.course_name}</p>
                            <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1"><Clock className="size-3" />{s.start_time} – {s.end_time}</span>
                              {s.room && <span className="flex items-center gap-1"><MapPin className="size-3" />Room {s.room}</span>}
                            </div>
                            {s.instructor && <p className="text-xs text-muted-foreground mt-0.5">{s.instructor}</p>}
                          </div>
                        )
                      })
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Desktop grid view */}
            <div className="hidden md:block bg-card rounded-xl shadow-sm border border-border overflow-x-auto">
              <div className="min-w-[800px]">
                <div className="grid border-b border-border" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                  <div className="border-r border-border px-3 py-3" />
                  {DAYS.map((d) => (
                    <div key={d} className="px-3 py-3 border-r border-border last:border-r-0">
                      <p className="text-sm font-semibold text-foreground">{d}</p>
                    </div>
                  ))}
                </div>

                <div className="relative" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                  <div className="absolute inset-0 grid" style={{ gridTemplateColumns: '80px repeat(5, 1fr)' }}>
                    <div className="border-r border-border">
                      {HOURS.map((h) => (
                        <div key={h} className="border-b border-border/50 px-2 flex items-start pt-1" style={{ height: `${CELL_HEIGHT}px` }}>
                          <span className="text-xs text-muted-foreground">{h}</span>
                        </div>
                      ))}
                    </div>
                    {DAYS.map((d) => (
                      <div key={d} className="border-r border-border last:border-r-0">
                        {HOURS.map((h) => (
                          <div key={h} className="border-b border-border/50" style={{ height: `${CELL_HEIGHT}px` }} />
                        ))}
                      </div>
                    ))}
                  </div>

                  <div className="relative" style={{ height: `${HOURS.length * CELL_HEIGHT}px` }}>
                    {schedule.map((s) => {
                      const dayIndex = DAYS.indexOf(s.day)
                      if (dayIndex < 0) return null
                      const startMin = timeToMinutes(s.start_time) - 8 * 60
                      const endMin = timeToMinutes(s.end_time) - 8 * 60
                      const top = (startMin / 60) * CELL_HEIGHT
                      const height = ((endMin - startMin) / 60) * CELL_HEIGHT - 4
                      const color = getCourseColor(s.course_code ?? '')

                      return (
                        <div
                          key={s.id}
                          className={cn('absolute rounded-lg px-2 py-1 text-xs border-l-4 overflow-hidden', color.bg, color.border)}
                          style={{
                            top: `${top}px`,
                            height: `${height}px`,
                            left: `calc(80px + ${dayIndex} * (calc(100% - 80px) / 5) + 2px)`,
                            width: `calc((100% - 80px) / 5 - 4px)`,
                          }}
                        >
                          <p className={cn('font-bold truncate', color.text)}>{s.course_code}</p>
                          <p className="text-muted-foreground truncate">{s.course_name}</p>
                          <p className="text-muted-foreground truncate">{s.start_time}–{s.end_time}</p>
                          {s.room && <p className="text-muted-foreground truncate">Room {s.room}</p>}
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
