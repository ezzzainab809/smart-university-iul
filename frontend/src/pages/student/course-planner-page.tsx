import {
  useCourseRecommendations,
  useGraduationPlan,
} from '@/hooks/queries/use-curriculum-queries'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Lightbulb, GraduationCap, BookOpen, CalendarRange,
  Sparkles, AlertTriangle, CheckCircle2,
} from 'lucide-react'

// ─── Theme tokens (match degree-progress-page) ───────────────────────────────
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
const tint = (accent: string, pct = 14) =>
  `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

function SectionHeader({
  icon: Icon, eyebrow, title, accent = GOLD,
}: {
  icon: React.ComponentType<{ className?: string }>
  eyebrow: string; title: string; accent?: string
}) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div
        className="size-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: tint(accent, 16), color: accent, border: `1px solid ${tint(accent, 40)}` }}
      >
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>{eyebrow}</p>
        <h2 className="font-serif text-lg" style={{ color: NAVY_DARK }}>{title}</h2>
      </div>
    </div>
  )
}

function RecommendationCard({ rank, code, name, credits, score, why }: {
  rank: number; code: string; name: string; credits: number; score: number; why: string
}) {
  const pct = Math.round(Math.min(1, Math.max(0, score)) * 100)
  return (
    <div
      className="rounded-2xl p-4 relative overflow-hidden"
      style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
    >
      <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
      <div className="flex items-start gap-3">
        <div className="size-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm font-bold" style={{ backgroundColor: tint(GOLD, 16), color: GOLD }}>
          {rank}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono font-bold" style={{ color: NAVY }}>{code}</span>
            <span className="text-sm font-serif" style={{ color: NAVY_DARK }}>{name}</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ color: TEXT_MUTED, backgroundColor: CARD_SOFT }}>{credits} cr</span>
          </div>
          <p className="text-[13px] mt-1.5" style={{ color: TEXT_MUTED }}>{why}</p>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex-1 rounded-full h-2 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
              <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${GOLD}, ${tint(GOLD, 65)})` }} />
            </div>
            <span className="text-[11px] font-bold tabular-nums" style={{ color: GOLD }}>{pct}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CoursePlannerPage() {
  const { data: recs, isLoading: loadingRecs } = useCourseRecommendations(5)
  const { data: plan, isLoading: loadingPlan } = useGraduationPlan()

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
            Plan Your Path
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Course <span className="italic" style={{ color: GOLD }}>Planner</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
            Smart recommendations and a prerequisite-aware plan to graduation.
          </p>
        </div>

        {/* Recommendations */}
        <section className="mb-8">
          <SectionHeader icon={Lightbulb} eyebrow="What to take next" title="Recommended Courses" />
          {loadingRecs ? (
            <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
          ) : recs && recs.length > 0 ? (
            <div className="space-y-3">
              {recs.map((r, i) => (
                <RecommendationCard key={r.code} rank={i + 1} code={r.code} name={r.name} credits={r.credits} score={r.score} why={r.why} />
              ))}
              <p className="text-[11px] flex items-center gap-1.5 mt-1" style={{ color: TEXT_MUTED }}>
                <Sparkles className="size-3" />
                Ranked by degree requirement and how many future courses each one unlocks.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
              <div className="size-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: tint(GREEN, 14), color: GREEN }}>
                <CheckCircle2 className="size-6" />
              </div>
              <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No eligible courses to recommend right now</p>
              <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>This usually means registration isn't open, or you've met your requirements.</p>
            </div>
          )}
        </section>

        {/* Graduation plan */}
        <section>
          <SectionHeader icon={GraduationCap} eyebrow="Prerequisite-aware schedule" title="Plan to Graduation" accent={NAVY_SOFT} />
          {loadingPlan ? (
            <div className="grid sm:grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
          ) : plan && plan.plan.length > 0 ? (
            <>
              <div
                className="flex items-center gap-2 text-sm rounded-xl px-4 py-2.5 mb-4"
                style={{ color: NAVY_DARK, backgroundColor: tint(NAVY_SOFT, 10), border: `1px solid ${tint(NAVY_SOFT, 36)}` }}
              >
                <CalendarRange className="size-4" style={{ color: NAVY }} />
                <span className="font-medium">
                  {plan.semesters_remaining} semester{plan.semesters_remaining === 1 ? '' : 's'} remaining to graduation
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {plan.plan.map((term) => (
                  <div key={term.term} className="rounded-2xl p-4 relative overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
                    <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${NAVY_SOFT}, transparent)` }} />
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[10px] tracking-[0.18em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>Term {term.term}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ color: NAVY, backgroundColor: tint(NAVY, 12) }}>{term.credits} cr</span>
                    </div>
                    <div className="space-y-1.5">
                      {term.courses.map((c) => (
                        <div key={c.code} className="flex items-center gap-2">
                          <BookOpen className="size-3.5 flex-shrink-0" style={{ color: NAVY_SOFT }} />
                          <span className="text-xs font-mono font-bold" style={{ color: NAVY }}>{c.code}</span>
                          <span className="text-[13px] font-serif truncate" style={{ color: NAVY_DARK }}>{c.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {plan.blocked_courses.length > 0 && (
                <div className="flex items-start gap-2 text-sm rounded-xl px-4 py-3 mt-4" style={{ color: CLAY, backgroundColor: tint(CLAY, 10), border: `1px solid ${tint(CLAY, 36)}` }}>
                  <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />
                  <span>
                    <span className="font-semibold">Some courses couldn't be scheduled</span> (unmet prerequisites):{' '}
                    {plan.blocked_courses.map((c) => c.code).join(', ')}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
              <div className="size-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: tint(GREEN, 14), color: GREEN }}>
                <GraduationCap className="size-6" />
              </div>
              <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>Nothing left to plan</p>
              <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>You've completed (or are enrolled in) all your remaining required courses.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
