import { useState } from 'react'
import { useExams } from '@/hooks/queries/use-student-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table'
import { Calendar, Clock, MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

function daysUntil(date: string) {
  const diff = Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  return diff
}

export default function ExamsPage() {
  const [filter, setFilter] = useState<'all' | 'midterm' | 'final'>('all')
  const { data: exams = [], isLoading } = useExams()

  const filtered = exams
    .filter((e) => filter === 'all' || e.exam_type === filter)
    .sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime())

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Exam Schedule</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Upcoming midterms and finals</p>
        </div>

        <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit mb-6">
          {(['all', 'midterm', 'final'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium transition-colors capitalize',
                filter === f ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f === 'all' ? 'All' : f === 'midterm' ? 'Midterms' : 'Finals'}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </div>
        ) : (
          <>
            {/* Mobile card view */}
            <div className="md:hidden space-y-3">
              {filtered.map((e) => {
                const days = daysUntil(e.exam_date)
                return (
                  <Card key={e.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-primary">{e.course_code}</p>
                          <p className="text-sm text-foreground">{e.course_name}</p>
                          <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1"><Calendar className="size-3" />{e.exam_date}</span>
                            <span className="flex items-center gap-1"><Clock className="size-3" />{e.start_time} – {e.end_time}</span>
                            <span className="flex items-center gap-1"><MapPin className="size-3" />{e.location}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <Badge variant={e.exam_type === 'final' ? 'destructive' : 'secondary'} className="capitalize mb-1">
                            {e.exam_type}
                          </Badge>
                          <p className={cn('text-xs font-medium', days <= 7 ? 'text-destructive' : days <= 30 ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground')}>
                            {days > 0 ? `${days}d left` : days === 0 ? 'Today' : 'Passed'}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            {/* Desktop table view */}
            <Card className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-right">Countdown</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((e) => {
                    const days = daysUntil(e.exam_date)
                    return (
                      <TableRow key={e.id}>
                        <TableCell>
                          <p className="font-semibold text-primary">{e.course_code}</p>
                          <p className="text-xs text-muted-foreground">{e.course_name}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={e.exam_type === 'final' ? 'destructive' : 'secondary'} className="capitalize">
                            {e.exam_type}
                          </Badge>
                        </TableCell>
                        <TableCell>{e.exam_date}</TableCell>
                        <TableCell>{e.start_time} – {e.end_time}</TableCell>
                        <TableCell>{e.location}</TableCell>
                        <TableCell className="text-right">
                          <span className={cn('text-sm font-medium', days <= 7 ? 'text-destructive' : days <= 30 ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted-foreground')}>
                            {days > 0 ? `${days} days` : days === 0 ? 'Today!' : 'Passed'}
                          </span>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
