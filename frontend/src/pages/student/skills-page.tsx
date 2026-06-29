import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Legend,
} from 'recharts'
import { useMyCompetency } from '@/hooks/queries/use-competency-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Award, Sparkles, Briefcase, BarChart3 } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const tint = (accent: string, pct = 14) =>
  `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

export default function SkillsPage() {
  const { data, isLoading } = useMyCompetency()

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-80 rounded-2xl" />
        <div className="grid sm:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </div>
    )
  }

  const domains = data?.domains ?? []
  const counted = data?.courses_counted ?? 0
  const chartData = domains.map((d) => ({
    domain: d.label,
    Proficiency: Math.round(d.proficiency * 100),
    Exposure: Math.round(d.exposure * 100),
  }))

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
            Your Competency Fingerprint
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            My <span className="italic" style={{ color: GOLD }}>Skills</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
            Built from {counted} completed course{counted === 1 ? '' : 's'} and your grades.
          </p>
        </div>

        {counted === 0 ? (
          <div className="rounded-2xl p-10 text-center" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: tint(GOLD, 14), color: GOLD }}>
              <BarChart3 className="size-6" />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No skills to show yet</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Your competency fingerprint appears once you've completed and passed some courses.</p>
          </div>
        ) : (
          <>
            {/* Radar */}
            <div className="rounded-2xl p-4 sm:p-6 mb-6 relative overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
              <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
              <div style={{ width: '100%', height: 360 }}>
                <ResponsiveContainer>
                  <RadarChart data={chartData} outerRadius="72%">
                    <PolarGrid stroke={BORDER} />
                    <PolarAngleAxis dataKey="domain" tick={{ fill: NAVY_DARK, fontSize: 11 }} />
                    <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: TEXT_MUTED, fontSize: 10 }} />
                    <Radar name="Proficiency" dataKey="Proficiency" stroke="#b8946c" fill="#b8946c" fillOpacity={0.45} />
                    <Radar name="Exposure" dataKey="Exposure" stroke="#2f3d4d" fill="#2f3d4d" fillOpacity={0.12} />
                    <Legend />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] flex items-center gap-1.5" style={{ color: TEXT_MUTED }}>
                <Sparkles className="size-3" />
                Proficiency = how well you did; Exposure = how much you've studied each area.
              </p>
            </div>

            {/* Specialization + careers */}
            {data?.specialization && (
              <div className="rounded-2xl p-5 mb-6" style={{ backgroundColor: tint(GOLD, 8), border: `1px solid ${tint(GOLD, 34)}` }}>
                <div className="flex items-center gap-2 mb-1.5">
                  <Award className="size-5" style={{ color: GOLD }} />
                  <span className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>Recommended specialization</span>
                </div>
                <p className="font-serif text-xl" style={{ color: NAVY_DARK }}>{data.specialization.label}</p>
                {data.careers.length > 0 && (
                  <div className="mt-3">
                    <span className="text-[11px] flex items-center gap-1.5 mb-2" style={{ color: TEXT_MUTED }}>
                      <Briefcase className="size-3.5" /> Aligned careers
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {data.careers.map((c) => (
                        <span key={c} className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ color: NAVY, backgroundColor: CARD, border: `1px solid ${BORDER}` }}>{c}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Per-domain bars */}
            <div className="rounded-2xl p-5" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
              <h2 className="font-serif text-lg mb-4" style={{ color: NAVY_DARK }}>Domain breakdown</h2>
              <div className="space-y-3.5">
                {domains.map((d) => (
                  <div key={d.key}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-medium" style={{ color: NAVY_DARK }}>{d.label}</span>
                      <span className="font-semibold tabular-nums" style={{ color: TEXT_MUTED }}>{Math.round(d.proficiency * 100)}%</span>
                    </div>
                    <div className="w-full rounded-full h-2.5 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
                      <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${Math.round(d.proficiency * 100)}%`, background: `linear-gradient(90deg, ${GOLD}, ${tint(GOLD, 65)})` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
