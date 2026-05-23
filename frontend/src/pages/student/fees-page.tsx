import { useFinancial } from '@/hooks/queries/use-student-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import { CheckCircle2, CircleAlert, Clock, DollarSign, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'

const STATUS_CONFIG: Record<
  string,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  paid: {
    label: 'Paid',
    className: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    icon: CheckCircle2,
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    icon: Clock,
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    icon: CircleAlert,
  },
}

const fmt = (n: number) =>
  n.toLocaleString(undefined, { style: 'currency', currency: 'USD' })

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  const Icon = cfg.icon
  return (
    <Badge variant="secondary" className={cn('gap-1.5', cfg.className)}>
      <Icon className="size-3" />
      {cfg.label}
    </Badge>
  )
}

export default function FeesPage() {
  const { data, isLoading, isError, error } = useFinancial()

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fees & Tuition</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Per-semester charges and remaining balance
          </p>
        </div>

        {isError && (
          <Alert variant="destructive">
            <CircleAlert className="size-4" />
            <AlertTitle>Couldn't load financial summary</AlertTitle>
            <AlertDescription>
              {(error as Error)?.message ?? 'Unknown error.'}
            </AlertDescription>
          </Alert>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard
            label="Total billed"
            value={data ? fmt(data.total_due) : undefined}
            icon={DollarSign}
            isLoading={isLoading}
          />
          <SummaryCard
            label="Paid"
            value={data ? fmt(data.total_paid) : undefined}
            icon={CheckCircle2}
            isLoading={isLoading}
            accent="text-green-600 dark:text-green-400"
          />
          <SummaryCard
            label="Balance remaining"
            value={data ? fmt(data.balance) : undefined}
            icon={Wallet}
            isLoading={isLoading}
            accent={
              data && data.balance > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-foreground'
            }
          />
        </div>

        {/* Per-semester records */}
        <Card>
          <CardContent className="pt-4 pb-2">
            <h2 className="text-sm font-semibold text-muted-foreground mb-2">
              PER-SEMESTER RECORDS
            </h2>

            {isLoading ? (
              <div className="space-y-2 py-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : data && data.records.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Semester</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Remaining</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.records.map((r) => {
                    const remaining = r.total_amount - r.paid_amount
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">
                          {r.semester}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmt(r.total_amount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmt(r.paid_amount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'text-right tabular-nums',
                            remaining > 0
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-muted-foreground',
                          )}
                        >
                          {fmt(remaining)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {r.due_date
                            ? new Date(r.due_date).toLocaleDateString()
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={r.status} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No financial records yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon: Icon,
  isLoading,
  accent,
}: {
  label: string
  value: string | undefined
  icon: typeof DollarSign
  isLoading: boolean
  accent?: string
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </div>
        {isLoading ? (
          <Skeleton className="h-7 w-24 mt-2" />
        ) : (
          <div
            className={cn(
              'text-2xl font-semibold mt-1 tabular-nums',
              accent ?? 'text-foreground',
            )}
          >
            {value}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
