import { useFinancial } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { CheckCircle2, CircleAlert, Clock, DollarSign, Wallet } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const STATUS_CONFIG: Record<string, { label: string; accent: string; icon: typeof CheckCircle2 }> = {
  paid: { label: 'Paid', accent: GREEN, icon: CheckCircle2 },
  pending: { label: 'Pending', accent: GOLD, icon: Clock },
  overdue: { label: 'Overdue', accent: RED, icon: CircleAlert },
}

const fmt = (n: number) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD' })

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending!
  const Icon = cfg.icon
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full" style={{ color: cfg.accent, backgroundColor: tint(cfg.accent, 16) }}>
      <Icon className="size-3" />{cfg.label}
    </span>
  )
}

export default function FeesPage() {
  const { data, isLoading, isError, error } = useFinancial()
  const paidPct = data && data.total_due > 0 ? Math.min(100, (data.total_paid / data.total_due) * 100) : 0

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
            Billing
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Fees &amp; <span className="italic" style={{ color: GOLD }}>Tuition</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Per-semester charges and remaining balance</p>
        </div>

        {isError && (
          <div className="rounded-xl p-4 flex items-start gap-2.5" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 40)}` }}>
            <CircleAlert className="size-4 mt-0.5 flex-shrink-0" style={{ color: RED }} />
            <div className="text-sm" style={{ color: NAVY_DARK }}>
              <p className="font-semibold">Couldn't load financial summary</p>
              <p style={{ color: TEXT_MUTED }}>{(error as Error)?.message ?? 'Unknown error.'}</p>
            </div>
          </div>
        )}

        {/* Summary tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatTile icon={DollarSign} label="Total Billed" value={data ? fmt(data.total_due) : undefined} accent={NAVY_SOFT} isLoading={isLoading} />
          <StatTile icon={CheckCircle2} label="Paid" value={data ? fmt(data.total_paid) : undefined} accent={GREEN} isLoading={isLoading} />
          <StatTile icon={Wallet} label="Balance Remaining" value={data ? fmt(data.balance) : undefined} accent={data && data.balance > 0 ? GOLD : NAVY_SOFT} isLoading={isLoading} />
        </div>

        {/* Payment progress */}
        {!isLoading && data && data.total_due > 0 && (
          <div className="rounded-2xl p-5 relative overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
            <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GREEN}, transparent)` }} />
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>Payment Progress</span>
              <span className="text-sm font-serif" style={{ color: NAVY_DARK }}>
                {fmt(data.total_paid)} <span style={{ color: TEXT_MUTED }}>/ {fmt(data.total_due)}</span>
              </span>
            </div>
            <div className="w-full rounded-full h-3 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
              <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${paidPct}%`, background: `linear-gradient(90deg, ${GREEN}, ${tint(GREEN, 65)})` }} />
            </div>
            <p className="text-[11px] mt-1.5 font-semibold" style={{ color: GREEN }}>{Math.round(paidPct)}% paid</p>
          </div>
        )}

        {/* Per-semester records */}
        <div className="rounded-2xl overflow-hidden relative" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
          <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          <div className="px-5 pt-4 pb-3">
            <h2 className="text-[10px] tracking-[0.26em] uppercase font-semibold" style={{ color: GOLD }}>Per-Semester Records</h2>
          </div>

          {isLoading ? (
            <div className="space-y-2 px-5 pb-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : data && data.records.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr style={{ borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
                    {['Semester', 'Total', 'Paid', 'Remaining', 'Due date', 'Status'].map((h, i) => (
                      <th key={h} className={`px-5 py-2.5 text-[11px] tracking-[0.1em] uppercase font-semibold ${i >= 1 && i <= 3 ? 'text-right' : 'text-left'}`} style={{ color: NAVY_SOFT }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.records.map((r, idx) => {
                    const remaining = r.total_amount - r.paid_amount
                    return (
                      <tr
                        key={r.id}
                        style={idx < data.records.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = CARD_SOFT)}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                      >
                        <td className="px-5 py-3 font-serif" style={{ color: NAVY_DARK }}>{r.semester}</td>
                        <td className="px-5 py-3 text-right tabular-nums" style={{ color: NAVY_DARK }}>{fmt(r.total_amount)}</td>
                        <td className="px-5 py-3 text-right tabular-nums" style={{ color: TEXT_MUTED }}>{fmt(r.paid_amount)}</td>
                        <td className="px-5 py-3 text-right tabular-nums font-semibold" style={{ color: remaining > 0 ? GOLD : TEXT_MUTED }}>{fmt(remaining)}</td>
                        <td className="px-5 py-3 text-sm" style={{ color: TEXT_MUTED }}>{r.due_date ? new Date(r.due_date).toLocaleDateString() : '—'}</td>
                        <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm py-8 text-center" style={{ color: TEXT_MUTED }}>No financial records yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}

function StatTile({
  label, value, icon: Icon, isLoading, accent,
}: {
  label: string; value: string | undefined; icon: typeof DollarSign; isLoading: boolean; accent: string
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
      {isLoading ? (
        <Skeleton className="h-9 w-24 mt-2" />
      ) : (
        <div className="text-2xl font-serif mt-2 tabular-nums" style={{ color: accent === NAVY_SOFT ? NAVY_DARK : accent }}>{value}</div>
      )}
    </div>
  )
}
