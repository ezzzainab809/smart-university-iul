import { useAdminStats } from '@/hooks/queries/use-admin-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { MessageSquare, Users, TrendingUp, Bell, BarChart3, ListOrdered, CircleAlert } from 'lucide-react'
import { TOP_QUESTIONS, DAILY_CONVERSATIONS } from '@/data/mock-data'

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

const MAX_DAILY = Math.max(...DAILY_CONVERSATIONS.map((d) => d.count))

function SectionCard({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl overflow-hidden relative" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
      <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
      <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
        <Icon className="size-4" style={{ color: GOLD }} />
        <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: GOLD }}>{title}</p>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

export default function AnalyticsPage() {
  const { data: stats, isLoading } = useAdminStats()

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
          </div>
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    )
  }

  const statTiles = [
    { icon: MessageSquare, label: 'Total Conversations', value: stats?.total_conversations?.toLocaleString() ?? '—', accent: GOLD },
    { icon: Users, label: 'Active Students', value: stats?.total_students?.toLocaleString() ?? '—', accent: STEEL },
    { icon: TrendingUp, label: 'Avg / Day', value: '176', accent: GREEN },
    { icon: Bell, label: 'Unanswered Queries', value: '23', accent: RED },
  ]

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Insights
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            <span className="italic" style={{ color: GOLD }}>Analytics</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Usage statistics for the Smart University Assistant</p>
        </div>

        {/* Summary tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {statTiles.map(({ icon: Icon, label, value, accent }) => (
            <div key={label} className="relative rounded-2xl p-4 overflow-hidden transition-transform hover:-translate-y-0.5" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
              <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(accent, 16), color: accent, border: `1px solid ${tint(accent, 40)}` }}>
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-serif leading-none" style={{ color: NAVY_DARK }}>{value}</p>
                  <p className="text-[10px] tracking-[0.14em] uppercase font-semibold mt-1.5 truncate" style={{ color: TEXT_MUTED }}>{label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {/* Daily conversations bar chart */}
          <SectionCard icon={BarChart3} title="Conversations This Week">
            <div className="flex items-end gap-3 h-44">
              {DAILY_CONVERSATIONS.map(({ day, count }) => (
                <div key={day} className="flex-1 flex flex-col items-center gap-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: NAVY_DARK }}>{count}</span>
                  <div
                    className="w-full rounded-t-lg transition-all duration-700"
                    style={{ height: `${(count / MAX_DAILY) * 120}px`, background: `linear-gradient(to top, ${NAVY}, ${NAVY_SOFT})`, minHeight: 6 }}
                  />
                  <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: TEXT_MUTED }}>{day}</span>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Top questions */}
          <SectionCard icon={ListOrdered} title="Most Asked Questions">
            <div className="space-y-3.5">
              {TOP_QUESTIONS.map(({ question, count, pct }, i) => (
                <div key={question}>
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <span className="text-xs truncate flex-1 flex items-center gap-2" style={{ color: NAVY_DARK }}>
                      <span className="inline-flex items-center justify-center size-4 rounded text-[9px] font-bold flex-shrink-0" style={{ color: GOLD, backgroundColor: tint(GOLD, 18) }}>{i + 1}</span>
                      {question}
                    </span>
                    <span className="text-xs font-semibold flex-shrink-0" style={{ color: NAVY_SOFT }}>{count}</span>
                  </div>
                  <div className="w-full rounded-full h-2 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
                    <div className="h-2 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${GOLD}, ${tint(GOLD, 65)})` }} />
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        {/* Unanswered queries */}
        <div className="mt-4">
          <SectionCard icon={CircleAlert} title="Recently Unanswered Queries">
            <div className="space-y-2">
              {[
                'What is the scholarship deadline for 2026-2027?',
                'Can I take more than 21 credits this semester?',
                'Where is the student counseling office?',
              ].map((q) => (
                <div key={q} className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 32)}` }}>
                  <span className="size-2 rounded-full flex-shrink-0" style={{ backgroundColor: RED }} />
                  <p className="text-sm" style={{ color: NAVY_DARK }}>{q}</p>
                  <span className="ml-auto text-[11px] font-semibold flex-shrink-0" style={{ color: RED }}>No answer found</span>
                </div>
              ))}
              <p className="text-xs mt-3" style={{ color: TEXT_MUTED }}>Add relevant content to your knowledge base to handle these queries.</p>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
