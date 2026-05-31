import { useTranscript } from '@/hooks/queries/use-student-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { GraduationCap, BookOpen, Award } from 'lucide-react'
import { cn } from '@/lib/utils'

const GRADE_COLORS: Record<string, string> = {
  'A+': 'text-green-600 dark:text-green-400',
  'A': 'text-green-600 dark:text-green-400',
  'A-': 'text-green-600 dark:text-green-400',
  'B+': 'text-blue-600 dark:text-blue-400',
  'B': 'text-blue-600 dark:text-blue-400',
  'B-': 'text-blue-600 dark:text-blue-400',
  'C+': 'text-yellow-600 dark:text-yellow-400',
  'C': 'text-yellow-600 dark:text-yellow-400',
  'C-': 'text-yellow-600 dark:text-yellow-400',
  'D+': 'text-orange-600 dark:text-orange-400',
  'D': 'text-orange-600 dark:text-orange-400',
  'D-': 'text-orange-600 dark:text-orange-400',
  'F': 'text-red-600 dark:text-red-400',
}

function gpaTierClass(gpa: number): string {
  if (gpa >= 3.7) return 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300'
  if (gpa >= 3.0) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
  if (gpa >= 2.0) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300'
  return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
}

export default function TranscriptPage() {
  const { data, isLoading } = useTranscript()

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Academic Transcript</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Per-semester grade history and cumulative GPA
          </p>
        </div>

        {isLoading || !data ? (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : data.semesters.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <GraduationCap className="size-12 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No completed courses yet.</p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Your grade history will appear here once a semester is finalized.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Cumulative summary */}
            <Card className="mb-6">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Award className="size-5 text-primary" />
                  <h2 className="text-base font-semibold text-foreground">Cumulative</h2>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">GPA</p>
                    <p className="text-2xl font-bold text-foreground">
                      {data.cumulative_gpa.toFixed(2)}
                      <span className="text-sm font-normal text-muted-foreground"> / 4.0</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Credits Earned</p>
                    <p className="text-2xl font-bold text-foreground">{data.total_credits_earned}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Credits Attempted</p>
                    <p className="text-2xl font-bold text-foreground">{data.total_credits_attempted}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Per-semester sections */}
            <div className="space-y-4">
              {data.semesters.map((sem) => (
                <Card key={sem.semester}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-border">
                      <div>
                        <h3 className="text-base font-semibold text-foreground">{sem.semester}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {sem.credits_earned} / {sem.credits_attempted} credits earned
                        </p>
                      </div>
                      <Badge className={cn('text-sm font-bold px-2.5 py-1', gpaTierClass(sem.gpa))}>
                        {sem.gpa.toFixed(2)} GPA
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      {sem.courses.map((c) => (
                        <div
                          key={c.id}
                          className="px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-mono font-semibold text-primary w-20 flex-shrink-0">
                              {c.course_code}
                            </span>
                            <span className="text-sm text-foreground flex-1 min-w-0 truncate">
                              {c.course_name}
                            </span>
                            {c.in_progress && (
                              <span className="text-[10px] tracking-[0.18em] uppercase font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 flex-shrink-0">
                                In progress
                              </span>
                            )}
                            <span
                              className={cn(
                                'text-lg font-bold w-10 text-right flex-shrink-0',
                                c.grade ? GRADE_COLORS[c.grade] ?? 'text-foreground' : 'text-muted-foreground',
                              )}
                            >
                              {c.grade ?? '—'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 ml-23 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <BookOpen className="size-3" />
                              {c.credits} cr
                            </span>
                                                       <span>
                              Partial{' '}
                              <span className="font-medium text-foreground">
                                {c.partial_grade != null ? c.partial_grade.toFixed(2) : '—'}
                              </span>
                              <span className="text-muted-foreground/60"> / 30</span>
                            </span>
                            <span>
                              Attendance{' '}
                              <span className="font-medium text-foreground">
                                {c.attendance_grade != null ? c.attendance_grade.toFixed(2) : '—'}
                              </span>
                              <span className="text-muted-foreground/60"> / 10</span>
                            </span>
                            <span>
                              Final{' '}
                              <span className="font-medium text-foreground">
                                {c.final_grade != null ? c.final_grade.toFixed(2) : '—'}
                              </span>
                              <span className="text-muted-foreground/60"> / 60</span>
                            </span>
                            <span>
                              Total{' '}
                              <span className="font-medium text-foreground">
                                {c.total_grade != null ? c.total_grade.toFixed(2) : '—'}
                              </span>
                              <span className="text-muted-foreground/60"> / 100</span>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
