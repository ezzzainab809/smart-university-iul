import { useState } from 'react'
import { useDegreeProgress, useGPA } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { CheckCircle2, Circle, Loader2, Star, TrendingUp, Award, Target, BookOpen } from 'lucide-react'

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
const CLAY = '#b06848'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

function StatTile({ icon: Icon, label, value, sub, accent }: {
  icon: React.ComponentType<{ className?: string }>
  label: string; value: string; sub?: string; accent: string
}) {
  return (
    <div
      className="relative rounded-2xl p-4 overflow-hidden transition-transform hover:-translate-y-0.5"
      style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
    >
      <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
      <div className="flex items-center gap-3">
        <div
          className="size-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: tint(accent, 16), color: accent, border: `1px solid ${tint(accent, 40)}` }}
        >
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-serif leading-none" style={{ color: NAVY_DARK }}>{value}</p>
          <p className="text-[10px] tracking-[0.16em] uppercase font-semibold mt-1.5 truncate" style={{ color: TEXT_MUTED }}>{label}</p>
        </div>
      </div>
      {sub && <p className="text-[11px] mt-2" style={{ color: TEXT_MUTED }}>{sub}</p>}
    </div>
  )
}

function Bar({ label, value, pct, accent }: { label: string; value: string; pct: number; accent: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span className="font-medium" style={{ color: TEXT_MUTED }}>{label}</span>
        <span className="font-semibold" style={{ color: NAVY_DARK }}>{value}</span>
      </div>
      <div className="w-full rounded-full h-2.5 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
        <div
          className="h-full rounded-full transition-all duration-1000"
          style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: `linear-gradient(90deg, ${accent}, ${tint(accent, 65)})` }}
        />
      </div>
    </div>
  )
}

export default function DegreeProgressPage() {
  const { data: progress, isLoading: loadingProgress } = useDegreeProgress()
  const { data: gpa, isLoading: loadingGPA } = useGPA()
  const [tab, setTab] = useState<'required' | 'in_progress' | 'elective'>('required')

  const loading = loadingProgress || loadingGPA

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    )
  }

  const pct = progress?.completion_percentage ?? 0
  const remaining = progress?.remaining_courses ?? []
  const inProgress = progress?.in_progress_courses ?? []
  const required = remaining.filter((c) => !c.is_elective)
  const elective = remaining.filter((c) => c.is_elective)
  const inProgressRequired = inProgress.filter((c) => !c.is_elective)
  const gpaMet = (gpa?.gpa ?? 0) >= 2.0

  // Ring geometry
  const R = 68
  const C = 2 * Math.PI * R
  const ringId = 'degreeRingGrad'

  const TABS = [
    { key: 'required' as const, label: 'Required', count: required.length },
    { key: 'in_progress' as const, label: 'In Progress', count: inProgress.length },
    { key: 'elective' as const, label: 'Electives', count: elective.length },
  ]
  const list = tab === 'required' ? required : tab === 'in_progress' ? inProgress : elective

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Path to Graduation
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Degree <span className="italic" style={{ color: GOLD }}>Progress</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>{progress?.degree_plan_name}</p>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatTile icon={TrendingUp} label="GPA" value={gpa?.gpa?.toFixed(2) ?? '—'} sub="out of 4.0" accent={NAVY_SOFT} />
          <StatTile icon={CheckCircle2} label="Credits Done" value={String(progress?.credits_completed ?? 0)} sub={`of ${progress?.total_credits_required}`} accent={GREEN} />
          <StatTile icon={Award} label="Credits Earned" value={String(gpa?.total_credits_earned ?? 0)} sub="passing grades" accent={GOLD} />
          <StatTile icon={Target} label="Completion" value={`${pct.toFixed(1)}%`} sub="degree progress" accent={GOLD} />
        </div>

        {/* Progress ring + bars */}
        <div className="rounded-2xl p-6 mb-6 relative overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
          <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* Gradient ring */}
            <div className="relative flex-shrink-0">
              <svg width="170" height="170" className="-rotate-90">
                <defs>
                  <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#b8946c" />
                    <stop offset="100%" stopColor="#2f3d4d" />
                  </linearGradient>
                </defs>
                <circle cx="85" cy="85" r={R} fill="none" stroke={CARD_SOFT} strokeWidth="14" />
                <circle
                  cx="85" cy="85" r={R} fill="none"
                  stroke={`url(#${ringId})`}
                  strokeWidth="14"
                  strokeDasharray={`${C}`}
                  strokeDashoffset={`${C * (1 - pct / 100)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.22,1,0.36,1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-serif" style={{ color: NAVY_DARK }}>{pct.toFixed(0)}%</span>
                <span className="text-[10px] tracking-[0.22em] uppercase font-semibold mt-0.5" style={{ color: GOLD }}>complete</span>
              </div>
            </div>

            {/* Breakdown bars */}
            <div className="flex-1 w-full space-y-4">
              <Bar
                label="Credits Completed"
                value={`${progress?.credits_completed} / ${progress?.total_credits_required}`}
                pct={pct}
                accent={NAVY}
              />
              {inProgressRequired.length > 0 && (
                <Bar
                  label="In Progress"
                  value={`${inProgressRequired.length} course${inProgressRequired.length > 1 ? 's' : ''} (${progress?.credits_in_progress ?? 0} cr)`}
                  pct={((progress?.credits_in_progress ?? 0) / (progress?.total_credits_required || 1)) * 100}
                  accent={GOLD}
                />
              )}
              <Bar
                label="Remaining Required"
                value={`${required.length} course${required.length === 1 ? '' : 's'}`}
                pct={(required.length / (required.length + (progress?.credits_completed ?? 1) / 3)) * 100}
                accent={CLAY}
              />

              <div
                className="flex items-center gap-2 text-sm rounded-lg px-3 py-2"
                style={gpaMet
                  ? { color: GREEN, backgroundColor: tint(GREEN, 10), border: `1px solid ${tint(GREEN, 36)}` }
                  : { color: CLAY, backgroundColor: tint(CLAY, 10), border: `1px solid ${tint(CLAY, 36)}` }}
              >
                {gpaMet ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
                <span className="font-medium">{gpaMet ? 'GPA requirement met (≥ 2.0)' : 'GPA below minimum requirement'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Course buckets */}
        <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
          {/* Custom tabs */}
          <div className="flex" style={{ borderBottom: `1px solid ${BORDER}` }}>
            {TABS.map((t) => {
              const active = tab === t.key
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className="relative flex-1 py-3.5 text-[13px] font-semibold transition-colors"
                  style={{ color: active ? NAVY_DARK : TEXT_MUTED }}
                >
                  {t.label}
                  <span className="ml-1.5 text-[11px] font-bold" style={{ color: active ? GOLD : TEXT_MUTED }}>
                    ({t.count})
                  </span>
                  {active && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 w-12 rounded-full" style={{ backgroundColor: GOLD }} />}
                </button>
              )
            })}
          </div>

          <div>
            {list.map((c, i) => {
              const isIP = tab === 'in_progress'
              const accent = isIP ? GOLD : tab === 'elective' ? NAVY_SOFT : NAVY
              return (
                <div
                  key={c.course_id}
                  className="flex items-center gap-3 px-5 py-3"
                  style={i < list.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}
                >
                  <div className="size-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(accent, 14), color: accent }}>
                    {isIP ? <Loader2 className="size-4 animate-spin" /> : <BookOpen className="size-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-mono font-bold mr-2" style={{ color: NAVY }}>{c.course_code}</span>
                    <span className="text-sm font-serif" style={{ color: NAVY_DARK }}>{c.course_name}</span>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={{ color: TEXT_MUTED, backgroundColor: CARD_SOFT }}>{c.credits} cr</span>
                </div>
              )
            })}
            {list.length === 0 && (
              <div className="flex flex-col items-center text-center py-12 px-6">
                <div className="size-12 rounded-full flex items-center justify-center mb-3" style={{ backgroundColor: tint(GREEN, 14), color: GREEN }}>
                  <Star className="size-6" />
                </div>
                <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>
                  {tab === 'in_progress' ? 'No courses currently in progress' : `All ${tab.replace('_', ' ')} requirements met!`}
                </p>
                <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>
                  {tab === 'in_progress' ? 'Enrolled courses will appear here.' : 'Great work — keep it up.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
