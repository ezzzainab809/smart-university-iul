import { useHodProfile, useHodDepartmentStats, useHodAnalytics } from '@/hooks/queries/use_hod_queries'
import {
  Users, GraduationCap, BookOpen, TrendingUp,
  AlertTriangle, Leaf, Flower2, CheckCircle, UserCheck,
  Sparkles, AlertCircle, Award,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip,
} from 'recharts'
import type {
  HodGpaBuckets, HodGpaByYearSeason, HodAtRiskByYear,
  HodPassRate, HodProfessorGpa,
} from '@/types'


const C = {
  bgPage: 'var(--iul-bg-page)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  gold: 'var(--iul-gold)',
  goldDark: 'var(--iul-gold-dark)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
} as const

type Accent = { color: string; bg: string; tint: string }
const ACCENT_NAVY: Accent = { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)',  tint: 'rgba(58, 85, 114, 0.05)' }
const ACCENT_GOLD: Accent = { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.06)' }
const ACCENT_SAGE: Accent = { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.05)' }
const ACCENT_CLAY: Accent = { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)',  tint: 'rgba(176, 104, 72, 0.05)' }

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5)  return 'Welcome back'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

// Loose academic-calendar tag based on the current month. Good enough as a
// visual hint without coupling to backend semester state.
function semesterTag(): string {
  const m = new Date().getMonth()
  if (m === 0)            return 'Winter break'
  if (m >= 1 && m <= 4)   return 'Spring semester'
  if (m >= 5 && m <= 7)   return 'Summer break'
  return 'Fall semester' // Sep–Dec
}

const GRADE_POINTS: Record<keyof HodGpaBuckets, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 }

function cohortStats(buckets: { A: number; B: number; C: number; D: number; F: number }) {
  const total = buckets.A + buckets.B + buckets.C + buckets.D + buckets.F
  if (total === 0) return { count: 0, gpa: null as number | null }
  const sum = buckets.A * GRADE_POINTS.A + buckets.B * GRADE_POINTS.B +
              buckets.C * GRADE_POINTS.C + buckets.D * GRADE_POINTS.D +
              buckets.F * GRADE_POINTS.F
  return { count: total, gpa: +(sum / total).toFixed(2) }
}

export default function HodDashboardPage() {
  const { data: profile, isLoading: profileLoading } = useHodProfile()
  const { data: stats, isLoading: statsLoading } = useHodDepartmentStats()
  const { data: analytics, isLoading: analyticsLoading } = useHodAnalytics()
  const lastName = profile?.last_name ?? '…'

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

  // ── Computed insights ────────────────────────────────────────────────────
  const totalAtRisk = (analytics?.at_risk_by_year ?? []).reduce((s, r) => s + r.count, 0)
  const worstPassCourse = (analytics?.pass_rate_per_course ?? [])[0]  // sorted lowest first by backend
  const topProf = (analytics?.gpa_per_professor ?? [])[0]              // sorted highest first

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* ─── Hero ─────────────────────────────────────────────────────── */}
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              {greeting()} · Head of Department
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2.25rem, 5vw, 3.25rem)', lineHeight: 1.05, color: C.navyDark }}>
            {profileLoading ? '…' : <>Dr. {lastName}</>}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" style={{ color: C.textMuted }}>
            <span style={{ color: C.textBody, fontWeight: 500 }}>{today}</span>
            <span style={{ color: C.border }}>·</span>
            <span>{semesterTag()}</span>
            {profile?.department?.name && (
              <>
                <span style={{ color: C.border }}>·</span>
                <span>{profile.department.name}</span>
              </>
            )}
          </div>
        </header>

        {/* ─── Insight strip ────────────────────────────────────────────── */}
        <section className="mb-12 grid grid-cols-1 md:grid-cols-3 gap-3">
          <InsightPill
            icon={AlertCircle}
            tone={totalAtRisk > 0 ? ACCENT_CLAY : ACCENT_SAGE}
            headline={
              analyticsLoading
                ? '—'
                : totalAtRisk > 0
                  ? `${totalAtRisk} student${totalAtRisk === 1 ? '' : 's'} at risk`
                  : 'No students at risk'
            }
            sub={totalAtRisk > 0 ? 'attendance below 75% or grade below 60' : 'attendance + grades on track'}
          />
          <InsightPill
            icon={AlertTriangle}
            tone={worstPassCourse && worstPassCourse.pass_rate < 60 ? ACCENT_CLAY : ACCENT_GOLD}
            headline={
              analyticsLoading
                ? '—'
                : worstPassCourse
                  ? `${worstPassCourse.code} · ${worstPassCourse.pass_rate}% pass`
                  : 'No completed enrollments'
            }
            sub={worstPassCourse ? `lowest pass rate (${worstPassCourse.passed}/${worstPassCourse.total})` : 'pass rate unavailable'}
          />
          <InsightPill
            icon={Award}
            tone={ACCENT_NAVY}
            headline={
              analyticsLoading
                ? '—'
                : topProf
                  ? `${topProf.name} · ${topProf.avg_gpa.toFixed(2)}`
                  : 'No graded enrollments'
            }
            sub={topProf ? `highest avg GPA assigned (${topProf.count} grades)` : 'professor GPA unavailable'}
          />
        </section>

        {/* ─── Stat grid ────────────────────────────────────────────────── */}
        <section className="mb-14 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            icon={Users} label="Professors" accent={ACCENT_NAVY}
            value={statsLoading ? '—' : String(stats?.professor_count ?? 0)}
            hint="teaching in your dept."
          />
          <StatCard
            icon={GraduationCap} label="Students" accent={ACCENT_SAGE}
            value={statsLoading ? '—' : String(stats?.student_count ?? 0)}
            hint="across all cohorts"
          />
          <StatCard
            icon={BookOpen} label="Courses" accent={ACCENT_GOLD}
            value={statsLoading ? '—' : String(stats?.course_count ?? 0)}
            hint="in your catalog"
          />
          <StatCard
            icon={TrendingUp} label="Avg GPA" accent={ACCENT_CLAY}
            value={statsLoading ? '—' : (stats?.average_gpa != null ? stats.average_gpa.toFixed(2) : '—')}
            hint="across all students"
          />
        </section>

        {/* ─── BAND 1 · Cohort Performance ──────────────────────────────── */}
        <BandHeader icon={Sparkles} eyebrow="Band 01" title="Cohort performance" />
        <section className="mb-14">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(analytics?.gpa_by_year_season ?? Array.from({ length: 5 }, (_, i) => ({
              year: i + 1,
              fall:   { A: 0, B: 0, C: 0, D: 0, F: 0 },
              spring: { A: 0, B: 0, C: 0, D: 0, F: 0 },
            } as HodGpaByYearSeason))).map((cohort) => (
              <CohortCard
                key={cohort.year}
                cohort={cohort}
                atRisk={(analytics?.at_risk_by_year ?? []).find((r: HodAtRiskByYear) => r.year === cohort.year)?.count ?? 0}
                loading={analyticsLoading}
              />
            ))}
          </div>
        </section>

        {/* ─── BAND 2 · Risk & Quality ──────────────────────────────────── */}
        <BandHeader icon={AlertTriangle} eyebrow="Band 02" title="Risk & quality" />
        <section className="mb-14 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard icon={AlertTriangle} title="At-risk students by year"
            hint="Counts students with attendance below 75% OR a total grade below 60 in any course."
            loading={analyticsLoading || !analytics}
            empty={(analytics?.at_risk_by_year ?? []).every((b) => b.count === 0)}
            emptyMessage="No at-risk students right now — nice."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(analytics?.at_risk_by_year ?? []).map((b) => ({
                  ...b,
                  label: b.year === 5 ? 'Year 5+' : `Year ${b.year}`,
                }))}
                margin={{ top: 10, right: 10, bottom: 0, left: -20 }}
              >
                <XAxis dataKey="label" tick={{ fill: C.textBody, fontSize: 12, fontWeight: 600 }} axisLine={{ stroke: C.border }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(176, 104, 72, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(value: unknown) => [`${value} student${value === 1 ? '' : 's'}`, 'At-risk']}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {(analytics?.at_risk_by_year ?? []).map((b) => (
                    <Cell key={b.year} fill={ACCENT_CLAY.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard icon={CheckCircle} title="Pass rate · lowest first"
            hint="% of completed enrollments with a passing grade. Red < 60 · gold 60–80 · sage 80+."
            loading={analyticsLoading || !analytics}
            empty={(analytics?.pass_rate_per_course ?? []).length === 0}
            emptyMessage="No completed enrollments yet."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.pass_rate_per_course ?? []}
                layout="vertical"
                margin={{ top: 4, right: 36, bottom: 0, left: 4 }}
              >
                <XAxis type="number" domain={[0, 100]} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="code" tick={{ fill: C.textBody, fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  cursor={{ fill: 'rgba(184, 148, 108, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { name?: string; passed?: number; total?: number } }) => [
                    `${value}% (${props.payload?.passed ?? 0}/${props.payload?.total ?? 0})`,
                    props.payload?.name ?? '',
                  ] as [string, string]}
                />
                <Bar dataKey="pass_rate" radius={[0, 6, 6, 0]}>
                  {(analytics?.pass_rate_per_course ?? []).map((c: HodPassRate) => {
                    const fill = c.pass_rate >= 80 ? ACCENT_SAGE.color
                               : c.pass_rate >= 60 ? ACCENT_GOLD.color
                               :                     ACCENT_CLAY.color
                    return <Cell key={c.code} fill={fill} />
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* ─── BAND 3 · Faculty ─────────────────────────────────────────── */}
        <BandHeader icon={Users} eyebrow="Band 03" title="Faculty" />
        <section className="mb-14 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard icon={UserCheck} title="Average GPA assigned · per professor"
            hint="Mean GPA points (A=4.0 … F=0.0) across grades each professor has assigned. Outliers may signal grade inflation or deflation."
            loading={analyticsLoading || !analytics}
            empty={(analytics?.gpa_per_professor ?? []).length === 0}
            emptyMessage="No graded enrollments tied to professors yet."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.gpa_per_professor ?? []}
                layout="vertical"
                margin={{ top: 4, right: 28, bottom: 0, left: 4 }}
              >
                <XAxis type="number" domain={[0, 4]} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: C.textBody, fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} width={110} />
                <Tooltip
                  cursor={{ fill: 'rgba(184, 148, 108, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { count?: number } }) => [
                    `${value} GPA · ${props.payload?.count ?? 0} grades`,
                    'Average',
                  ] as [string, string]}
                />
                <Bar dataKey="avg_gpa" fill={ACCENT_NAVY.color} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard icon={BookOpen} title="Top courses · current enrolment"
            hint={`Top ${Math.min(7, analytics?.enrollment_per_course.length ?? 0)} courses by students currently enrolled.`}
            loading={analyticsLoading || !analytics}
            empty={(analytics?.enrollment_per_course ?? []).length === 0}
            emptyMessage="No enrolments this semester yet."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics?.enrollment_per_course ?? []}
                layout="vertical"
                margin={{ top: 4, right: 16, bottom: 0, left: 4 }}
              >
                <XAxis type="number" allowDecimals={false} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="code" tick={{ fill: C.textBody, fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  cursor={{ fill: 'rgba(184, 148, 108, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { name?: string } }) => [
                    `${value} enrolled`,
                    props.payload?.name ?? '',
                  ] as [string, string]}
                />
                <Bar dataKey="count" fill={ACCENT_GOLD.color} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

      </div>
    </div>
  )
}

// ── Insight pill (under hero) ───────────────────────────────────────────────

function InsightPill({
  icon: Icon, tone, headline, sub,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  tone: Accent
  headline: string
  sub: string
}) {
  return (
    <div
      className="group relative rounded-2xl pl-5 pr-4 py-4 flex items-center gap-3.5 overflow-hidden transition-all hover:-translate-y-0.5"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 1px 2px rgba(31,42,56,0.04)',
      }}
    >
      {/* Left accent stripe — full-height, signals severity at a glance */}
      <span
        aria-hidden
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ backgroundColor: tone.color }}
      />
      <div
        className="size-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: tone.bg, color: tone.color }}
      >
        <Icon className="size-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: C.navyDark }}>
          {headline}
        </p>
        <p className="text-[11px] mt-1 leading-snug" style={{ color: C.textMuted }}>
          {sub}
        </p>
      </div>
    </div>
  )
}

// ── Stat card (refined) ─────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, accent, hint,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  value: string
  accent: Accent
  hint?: string
}) {
  return (
    <div
      className="rounded-2xl p-5 transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
          {label}
        </p>
        <div
          className="size-8 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: accent.bg, color: accent.color }}
        >
          <Icon className="size-4" />
        </div>
      </div>
      <p className="font-serif" style={{ fontSize: '2.25rem', lineHeight: 1, color: C.navyDark, letterSpacing: '-0.01em' }}>
        {value}
      </p>
      {/* Accent rule + hint — fills the empty space below the number with meaningful context */}
      <div className="mt-4 pt-3 flex items-center gap-2" style={{ borderTop: `1px solid ${C.borderSoft}` }}>
        <span className="h-px w-3" style={{ backgroundColor: accent.color }} />
        <p className="text-[11px] truncate" style={{ color: C.textMuted }}>
          {hint ?? '—'}
        </p>
      </div>
    </div>
  )
}

// ── Band header (group of charts) ───────────────────────────────────────────

function BandHeader({
  icon: Icon, eyebrow, title,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  eyebrow: string
  title: string
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="text-[9px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: C.gold }}>
          {eyebrow}
        </p>
        <div className="flex items-center gap-2">
          <Icon className="size-4" style={{ color: C.navySoft }} />
          <h2 className="font-serif" style={{ fontSize: '1.25rem', lineHeight: 1.2, color: C.navyDark }}>
            {title}
          </h2>
        </div>
      </div>
      <span className="h-px flex-1 mb-1.5 max-w-[40%]" style={{ backgroundColor: C.border }} />
    </div>
  )
}

// ── Generic chart-card wrapper ──────────────────────────────────────────────

function ChartCard({
  icon: Icon, title, hint, loading, empty, emptyMessage, children, height = 240,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  title: string
  hint?: string
  loading?: boolean
  empty?: boolean
  emptyMessage?: string
  children: React.ReactNode
  height?: number
}) {
  return (
    <div
      className="rounded-2xl p-6"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center gap-2 mb-4">
        <Icon className="size-3.5" style={{ color: C.gold }} />
        <h3 className="text-[10px] tracking-[0.28em] uppercase font-semibold" style={{ color: C.gold }}>
          {title}
        </h3>
      </div>
      <div style={{ height }}>
        {loading ? (
          <div className="h-full w-full rounded-xl animate-pulse" style={{ backgroundColor: C.bgCardSoft }} />
        ) : empty ? (
          <p className="text-sm text-center pt-12" style={{ color: C.textMuted }}>
            {emptyMessage ?? 'No data.'}
          </p>
        ) : (
          children
        )}
      </div>
      {hint && (
        <p className="text-[11px] mt-3 leading-relaxed" style={{ color: C.textMuted }}>
          {hint}
        </p>
      )}
    </div>
  )
}

// ── Cohort card (Fall + Spring grade distribution, rich header) ─────────────

const GRADE_KEYS: Array<keyof HodGpaBuckets> = ['A', 'B', 'C', 'D', 'F']
const GRADE_COLORS: Record<keyof HodGpaBuckets, string> = {
  A: ACCENT_SAGE.color,
  B: ACCENT_NAVY.color,
  C: ACCENT_GOLD.color,
  D: ACCENT_CLAY.color,
  F: '#6e2818',
}

function MiniGradeBars({
  buckets, accentColor, seasonIcon: SeasonIcon, seasonLabel,
}: {
  buckets: HodGpaBuckets
  accentColor: string
  seasonIcon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  seasonLabel: string
}) {
  const data = GRADE_KEYS.map((k) => ({ grade: k, count: buckets[k] }))
  const total = data.reduce((sum, d) => sum + d.count, 0)

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-1.5 mb-1.5">
        <SeasonIcon className="size-3" style={{ color: accentColor }} />
        <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: accentColor }}>
          {seasonLabel}
        </p>
        <span className="text-[10px] ml-auto" style={{ color: C.textMuted }}>
          {total} {total === 1 ? 'grade' : 'grades'}
        </span>
      </div>
      <div className="h-[130px]">
        {total === 0 ? (
          <div className="h-full flex items-center justify-center text-[10px]" style={{ color: C.textMuted }}>
            No grades recorded
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -28 }}>
              <XAxis dataKey="grade" tick={{ fill: C.textBody, fontSize: 10, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: C.textMuted, fontSize: 9 }} axisLine={false} tickLine={false} width={20} />
              <Tooltip
                cursor={{ fill: 'rgba(184, 148, 108, 0.08)' }}
                contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 11 }}
                labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                formatter={(value: unknown) => [`${value}`, 'students']}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {data.map((d) => <Cell key={d.grade} fill={GRADE_COLORS[d.grade]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}

function CohortCard({
  cohort, atRisk, loading,
}: {
  cohort: HodGpaByYearSeason
  atRisk: number
  loading?: boolean
}) {
  if (loading) {
    return (
      <div className="rounded-2xl p-6 h-[220px] animate-pulse"
        style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
    )
  }

  const yearLabel = cohort.year === 5 ? 'Year 5+' : `Year ${cohort.year}`
  // Use combined (fall + spring) buckets for the cohort headline stats so the
  // numbers describe the whole cohort, not a single semester.
  const combined = {
    A: cohort.fall.A + cohort.spring.A,
    B: cohort.fall.B + cohort.spring.B,
    C: cohort.fall.C + cohort.spring.C,
    D: cohort.fall.D + cohort.spring.D,
    F: cohort.fall.F + cohort.spring.F,
  }
  const { count, gpa } = cohortStats(combined)
  const hasAtRisk = atRisk > 0

  return (
    <div
      className="rounded-2xl p-6 transition-all"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)',
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[10px] tracking-[0.25em] uppercase font-semibold px-2 py-0.5 rounded"
            style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
          >
            {yearLabel}
          </span>
          <span className="text-[11px]" style={{ color: C.textMuted }}>
            {gpa != null ? <>avg {gpa.toFixed(2)} · {count} grade{count === 1 ? '' : 's'}</> : 'no grades yet'}
          </span>
        </div>
        {hasAtRisk && (
          <span
            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded"
            style={{ color: ACCENT_CLAY.color, backgroundColor: '#fff', border: `1px solid ${ACCENT_CLAY.bg}` }}
            title={`${atRisk} at-risk student${atRisk === 1 ? '' : 's'} in this cohort`}
          >
            <AlertCircle className="size-3" />
            {atRisk} at risk
          </span>
        )}
      </div>
      <div className="flex gap-4">
        <MiniGradeBars
          buckets={cohort.fall}
          accentColor={ACCENT_CLAY.color}
          seasonIcon={Leaf}
          seasonLabel="Fall"
        />
        <div className="w-px self-stretch" style={{ backgroundColor: C.borderSoft }} />
        <MiniGradeBars
          buckets={cohort.spring}
          accentColor={ACCENT_SAGE.color}
          seasonIcon={Flower2}
          seasonLabel="Spring"
        />
      </div>
    </div>
  )
}

// Suppress unused-warning for HodProfessorGpa: it's a type used implicitly via analytics.
export type _HodProfessorGpa = HodProfessorGpa
