import { useTranscript } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { GraduationCap, BookOpen, Award } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const SAND = 'var(--iul-sand)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const STEEL = '#4d6b80'
const CLAY = '#b06848'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

function gradeAccent(grade?: string | null): string {
  if (!grade) return TEXT_MUTED
  const g = grade[0]
  if (g === 'A') return GREEN
  if (g === 'B') return STEEL
  if (g === 'C') return GOLD
  if (g === 'D') return CLAY
  return RED
}
function gpaTier(gpa: number): string {
  if (gpa >= 3.7) return GREEN
  if (gpa >= 3.0) return STEEL
  if (gpa >= 2.0) return GOLD
  return RED
}

function Metric({ label, value, max }: { label: string; value: number | null; max: number }) {
  return (
    <span
      className="inline-flex items-baseline gap-1 px-2 py-1 rounded-md text-[11px]"
      style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}
    >
      <span style={{ color: TEXT_MUTED }}>{label}</span>
      <span className="font-semibold" style={{ color: NAVY_DARK }}>{value != null ? value.toFixed(2) : '—'}</span>
      <span style={{ color: TEXT_MUTED }}>/ {max}</span>
    </span>
  )
}

export default function TranscriptPage() {
  const { data, isLoading } = useTranscript()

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
            Grade History
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Academic <span className="italic" style={{ color: GOLD }}>Transcript</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Per-semester grade history and cumulative GPA</p>
        </div>

        {isLoading || !data ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        ) : data.semesters.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <GraduationCap className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No completed courses yet</p>
            <p className="text-xs mt-1 max-w-sm" style={{ color: TEXT_MUTED }}>
              Your grade history will appear here once a semester is finalized.
            </p>
          </div>
        ) : (
          <>
            {/* Cumulative hero */}
            <div
              className="relative rounded-2xl p-6 mb-6 overflow-hidden text-white"
              style={{ background: `linear-gradient(135deg, ${NAVY_DARK}, ${NAVY} 55%, ${NAVY_SOFT})`, boxShadow: '0 18px 40px -22px rgba(31,42,56,0.6)' }}
            >
              <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
              <div className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full" style={{ border: `1px solid ${GOLD}33` }} />

              <div className="relative flex items-center gap-3 mb-5">
                <div
                  className="size-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)' }}
                >
                  <Award className="size-5" style={{ color: SAND }} />
                </div>
                <p className="text-[10px] tracking-[0.26em] uppercase font-semibold" style={{ color: GOLD }}>
                  Cumulative Record
                </p>
              </div>

              <div className="relative grid grid-cols-3 gap-4">
                <div>
                  <p className="text-[10px] tracking-[0.18em] uppercase font-semibold text-white/50 mb-1">GPA</p>
                  <p className="font-serif text-3xl leading-none">
                    {data.cumulative_gpa.toFixed(2)}<span className="text-base text-white/50"> / 4.0</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.18em] uppercase font-semibold text-white/50 mb-1">Credits Earned</p>
                  <p className="font-serif text-3xl leading-none">{data.total_credits_earned}</p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.18em] uppercase font-semibold text-white/50 mb-1">Attempted</p>
                  <p className="font-serif text-3xl leading-none">{data.total_credits_attempted}</p>
                </div>
              </div>
            </div>

            {/* Per-semester sections */}
            <div className="space-y-4">
              {data.semesters.map((sem) => {
                const tier = gpaTier(sem.gpa)
                return (
                  <div
                    key={sem.semester}
                    className="relative rounded-2xl overflow-hidden"
                    style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  >
                    <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${tier}, transparent)` }} />
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3 mb-4 pb-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
                        <div>
                          <h3 className="font-serif text-lg" style={{ color: NAVY_DARK }}>{sem.semester}</h3>
                          <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>
                            {sem.credits_earned} / {sem.credits_attempted} credits earned
                          </p>
                        </div>
                        <span
                          className="text-sm font-bold px-3 py-1 rounded-full flex-shrink-0"
                          style={{ color: tier, backgroundColor: tint(tier, 16) }}
                        >
                          {sem.gpa.toFixed(2)} GPA
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {sem.courses.map((c) => {
                          const gc = gradeAccent(c.grade)
                          return (
                            <div key={c.id} className="px-3 py-2.5 rounded-lg transition-colors" style={{ backgroundColor: 'transparent' }}
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = CARD_SOFT)}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-sm font-mono font-bold w-20 flex-shrink-0" style={{ color: NAVY }}>
                                  {c.course_code}
                                </span>
                                <span className="text-sm font-serif flex-1 min-w-0 truncate" style={{ color: NAVY_DARK }}>
                                  {c.course_name}
                                </span>
                                {c.in_progress && (
                                  <span className="text-[10px] tracking-[0.14em] uppercase font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>
                                    In progress
                                  </span>
                                )}
                                <span
                                  className="size-9 rounded-full flex items-center justify-center flex-shrink-0 font-serif font-bold text-base"
                                  style={c.grade
                                    ? { color: gc, backgroundColor: tint(gc, 16), border: `1.5px solid ${gc}` }
                                    : { color: TEXT_MUTED }}
                                >
                                  {c.grade ?? '—'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-2 ml-[5.75rem]">
                                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md" style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}`, color: TEXT_MUTED }}>
                                  <BookOpen className="size-3" />{c.credits} cr
                                </span>
                                <Metric label="Partial" value={c.partial_grade} max={30} />
                                <Metric label="Attendance" value={c.attendance_grade} max={10} />
                                <Metric label="Final" value={c.final_grade} max={60} />
                                <Metric label="Total" value={c.total_grade} max={100} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
