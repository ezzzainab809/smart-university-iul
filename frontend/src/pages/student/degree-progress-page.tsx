import { useDegreeProgress, useGPA } from '@/hooks/queries/use-student-queries'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { CheckCircle, Circle, Loader2, Star } from 'lucide-react'
import { cn } from '@/lib/utils'

function StatCard({ label, value, sub, color = 'primary' }: { label: string; value: string; sub?: string; color?: string }) {
  const styles: Record<string, string> = {
    primary: 'bg-primary/10 text-primary border-primary/20',
    green: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800',
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800',
    purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800',
  }
  return (
    <div className={cn('rounded-xl border p-4', styles[color])}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-sm font-medium mt-0.5">{label}</p>
      {sub && <p className="text-xs opacity-70 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function DegreeProgressPage() {
  const { data: progress, isLoading: loadingProgress } = useDegreeProgress()
  const { data: gpa, isLoading: loadingGPA } = useGPA()

  const loading = loadingProgress || loadingGPA

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    )
  }

  const pct = progress?.completion_percentage ?? 0
  const remaining = progress?.remaining_courses ?? []
  const inProgress = progress?.in_progress_courses ?? []
  const required = remaining.filter((c) => !c.is_elective)
  const elective = remaining.filter((c) => c.is_elective)
  const inProgressRequired = inProgress.filter((c) => !c.is_elective)

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Degree Progress</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{progress?.degree_plan_name}</p>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="GPA" value={gpa?.gpa?.toFixed(2) ?? '—'} sub="out of 4.0" color="primary" />
          <StatCard label="Credits Done" value={String(progress?.credits_completed ?? 0)} sub={`of ${progress?.total_credits_required}`} color="green" />
          <StatCard label="Credits Earned" value={String(gpa?.total_credits_earned ?? 0)} sub="passing grades" color="purple" />
          <StatCard label="Completion" value={`${pct.toFixed(1)}%`} sub="degree progress" color="yellow" />
        </div>

        {/* Progress ring + bar */}
        <Card className="p-6 mb-6">
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* SVG Ring */}
            <div className="relative flex-shrink-0">
              <svg width="160" height="160" className="-rotate-90">
                <circle cx="80" cy="80" r="68" fill="none" className="stroke-muted" strokeWidth="14" />
                <circle
                  cx="80" cy="80" r="68" fill="none"
                  className="stroke-primary"
                  strokeWidth="14"
                  strokeDasharray={`${2 * Math.PI * 68}`}
                  strokeDashoffset={`${2 * Math.PI * 68 * (1 - pct / 100)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-primary">{pct.toFixed(0)}%</span>
                <span className="text-xs text-muted-foreground">complete</span>
              </div>
            </div>

            {/* Breakdown bars */}
            <div className="flex-1 w-full space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground font-medium">Credits Completed</span>
                  <span className="text-foreground font-semibold">{progress?.credits_completed} / {progress?.total_credits_required}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-3">
                  <div className="bg-primary h-3 rounded-full transition-all duration-1000" style={{ width: `${pct}%` }} />
                </div>
              </div>

              {inProgressRequired.length > 0 && (
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground font-medium">In Progress</span>
                    <span className="text-foreground font-semibold">{inProgressRequired.length} course{inProgressRequired.length > 1 ? 's' : ''} ({progress?.credits_in_progress ?? 0} cr)</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3">
                    <div
                      className="bg-blue-400 h-3 rounded-full"
                      style={{ width: `${((progress?.credits_in_progress ?? 0) / (progress?.total_credits_required || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground font-medium">Remaining Required</span>
                  <span className="text-foreground font-semibold">{required.length} course{required.length === 1 ? '' : 's'}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-3">
                  <div
                    className="bg-orange-400 h-3 rounded-full"
                    style={{ width: `${(required.length / (required.length + (progress?.credits_completed ?? 1) / 3)) * 100}%` }}
                  />
                </div>
              </div>

              {(gpa?.gpa ?? 0) >= 2.0 ? (
                <div className="flex items-center gap-2 text-green-600 dark:text-green-400 text-sm">
                  <CheckCircle className="size-4" />
                  <span>GPA requirement met (&ge; 2.0)</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-destructive text-sm">
                  <Circle className="size-4" />
                  <span>GPA below minimum requirement</span>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Course buckets */}
        <Card className="overflow-hidden">
          <Tabs defaultValue="required">
            <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-0">
              <TabsTrigger value="required" className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
                Required ({required.length})
              </TabsTrigger>
              <TabsTrigger value="in_progress" className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
                In Progress ({inProgress.length})
              </TabsTrigger>
              <TabsTrigger value="elective" className="flex-1 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
                Electives ({elective.length})
              </TabsTrigger>
            </TabsList>

            {(['required', 'in_progress', 'elective'] as const).map((tab) => {
              const list = tab === 'required' ? required : tab === 'in_progress' ? inProgress : elective
              const isInProgressTab = tab === 'in_progress'
              return (
                <TabsContent key={tab} value={tab} className="mt-0">
                  <div className="divide-y divide-border">
                    {list.map((c) => (
                      <div key={c.course_id} className="flex items-center gap-3 px-5 py-3">
                        {isInProgressTab ? (
                          <Loader2 className="size-4 text-blue-500 flex-shrink-0 animate-spin" />
                        ) : (
                          <Circle className="size-4 text-muted-foreground flex-shrink-0" />
                        )}
                        <div className="flex-1">
                          <span className="text-xs font-mono text-primary font-semibold mr-2">{c.course_code}</span>
                          <span className="text-sm text-foreground">{c.course_name}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">{c.credits} cr</span>
                      </div>
                    ))}
                    {list.length === 0 && (
                      <div className="flex items-center gap-2 px-5 py-6 text-green-600 dark:text-green-400">
                        <Star className="size-5" />
                        <p className="text-sm">
                          {isInProgressTab
                            ? 'No courses currently in progress.'
                            : `All ${tab.replace('_', ' ')} requirements met!`}
                        </p>
                      </div>
                    )}
                  </div>
                </TabsContent>
              )
            })}
          </Tabs>
        </Card>
      </div>
    </div>
  )
}
