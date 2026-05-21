import { useState } from 'react'
import { useCourses } from '@/hooks/queries/use-student-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<string, string> = {
  enrolled: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  dropped: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  failed: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
}

const GRADE_COLORS: Record<string, string> = {
  'A': 'text-green-600 dark:text-green-400',
  'A-': 'text-green-600 dark:text-green-400',
  'B+': 'text-blue-600 dark:text-blue-400',
  'B': 'text-blue-600 dark:text-blue-400',
  'C+': 'text-yellow-600 dark:text-yellow-400',
  'C': 'text-yellow-600 dark:text-yellow-400',
  'D': 'text-orange-600 dark:text-orange-400',
  'F': 'text-red-600 dark:text-red-400',
}

export default function CoursesPage() {
  const [filter, setFilter] = useState<'all' | 'enrolled' | 'completed'>('all')
  const [semester, setSemester] = useState<string>('')
  const { data: courses = [], isLoading } = useCourses()

  const filtered = courses.filter((c) => {
    if (filter !== 'all' && c.status !== filter) return false
    if (semester && c.semester !== semester) return false
    return true
  })

  const semesters = [...new Set(courses.map((c) => c.semester))]

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">My Courses</h1>
          <p className="text-sm text-muted-foreground mt-0.5">View enrolled and completed courses</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {(['all', 'enrolled', 'completed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-medium transition-colors capitalize',
                  filter === f ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="text-sm border border-input rounded-lg px-3 py-2 bg-background text-foreground"
          >
            <option value="">All Semesters</option>
            {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">No courses found.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <Card key={c.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-mono font-semibold text-primary">{c.course_code}</span>
                        <Badge className={cn('text-xs', STATUS_STYLES[c.status])}>
                          {c.status}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium text-foreground">{c.course_name}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><BookOpen className="size-3" />{c.credits} credits</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{c.semester}</p>
                    </div>
                    {c.grade && (
                      <div className="text-right">
                        <span className={cn('text-2xl font-bold', GRADE_COLORS[c.grade] ?? 'text-foreground')}>
                          {c.grade}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
