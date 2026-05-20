import { useAdminStats } from '@/hooks/queries/use-admin-queries'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { MessageSquare, Users, TrendingUp, Bell } from 'lucide-react'
import { TOP_QUESTIONS, DAILY_CONVERSATIONS } from '@/data/mock-data'

const MAX_DAILY = Math.max(...DAILY_CONVERSATIONS.map((d) => d.count))

export default function AnalyticsPage() {
  const { data: stats, isLoading } = useAdminStats()

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Usage statistics for the Smart University Assistant</p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { icon: MessageSquare, label: 'Total Conversations', value: stats?.total_conversations?.toLocaleString(), color: 'text-admin-accent bg-orange-50 border-orange-100 dark:bg-orange-900/30 dark:border-orange-800' },
            { icon: Users, label: 'Active Students', value: stats?.total_students?.toLocaleString(), color: 'text-blue-600 bg-blue-50 border-blue-100 dark:bg-blue-900/30 dark:border-blue-800' },
            { icon: TrendingUp, label: 'Avg / Day', value: '176', color: 'text-green-600 bg-green-50 border-green-100 dark:bg-green-900/30 dark:border-green-800' },
            { icon: Bell, label: 'Unanswered Queries', value: '23', color: 'text-red-600 bg-red-50 border-red-100 dark:bg-red-900/30 dark:border-red-800' },
          ].map(({ icon: Icon, label, value, color }) => (
            <Card key={label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`size-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${color}`}>
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Daily conversations bar chart */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Conversations This Week</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-end gap-3 h-40">
                {DAILY_CONVERSATIONS.map(({ day, count }) => (
                  <div key={day} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-xs text-muted-foreground">{count}</span>
                    <div
                      className="w-full bg-admin-accent rounded-t-md transition-all duration-500"
                      style={{ height: `${(count / MAX_DAILY) * 120}px` }}
                    />
                    <span className="text-xs text-muted-foreground">{day}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Top questions */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Most Asked Questions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {TOP_QUESTIONS.map(({ question, count, pct }, i) => (
                <div key={question}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground truncate flex-1 pr-2">
                      <span className="text-muted-foreground/60 mr-1">{i + 1}.</span>
                      {question}
                    </span>
                    <span className="text-xs font-medium text-foreground flex-shrink-0">{count}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div
                      className="bg-admin-accent h-1.5 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Unanswered queries */}
        <Card className="mt-6">
          <CardHeader><CardTitle className="text-sm">Recently Unanswered Queries</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {[
              'What is the scholarship deadline for 2026-2027?',
              'Can I take more than 21 credits this semester?',
              'Where is the student counseling office?',
            ].map((q) => (
              <div key={q} className="flex items-center gap-3 px-3 py-2.5 bg-destructive/10 border border-destructive/20 rounded-lg">
                <div className="size-2 rounded-full bg-destructive flex-shrink-0" />
                <p className="text-sm text-foreground">{q}</p>
                <span className="ml-auto text-xs text-destructive flex-shrink-0">No answer found</span>
              </div>
            ))}
            <p className="text-xs text-muted-foreground mt-3">Add relevant content to your knowledge base to handle these queries.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
