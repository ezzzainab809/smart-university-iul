import {
  useDeanProfile, useDeanFacultyStats, useDeanDepartments,
} from '@/hooks/queries/use_dean_queries'
import {
  Building2, Users, GraduationCap, BookOpen, TrendingUp,
  BarChart3, AlertTriangle, UserCheck,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip,
} from 'recharts'
import type { DeanDepartmentSummary } from '@/types'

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
function gpaAccent(gpa: number): Accent {
  if (gpa >= 3.3) return ACCENT_SAGE
  if (gpa >= 2.0) return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function DeanDashboardPage() {
  const { data: profile, isLoading: profileLoading } = useDeanProfile()
  const { data: stats, isLoading: statsLoading } = useDeanFacultyStats()
  const { data: departments = [], isLoading: deptsLoading } = useDeanDepartments()

  const lastName = profile?.last_name ?? '…'
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Hero */}
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              {greeting()} · Dean · {profile?.faculty?.code ?? 'Faculty'}
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2.25rem, 5vw, 3.25rem)', lineHeight: 1.05, color: C.navyDark }}>
            {profileLoading ? '…' : <>Dr. {lastName}</>}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" style={{ color: C.textMuted }}>
            <span style={{ color: C.textBody, fontWeight: 500 }}>{today}</span>
            {profile?.faculty?.code && (
              <>
                <span style={{ color: C.border }}>·</span>
                <span>{profile.faculty.name} · {profile.faculty.code}</span>
              </>
            )}
          </div>
        </header>

        {/* Stat grid */}
        <section className="mb-14 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={Building2}     label="Departments" accent={ACCENT_NAVY}
            value={statsLoading ? '—' : String(stats?.department_count ?? 0)}
            hint="in your faculty" />
          <StatCard icon={Users}         label="Professors"  accent={ACCENT_SAGE}
            value={statsLoading ? '—' : String(stats?.professor_count ?? 0)}
            hint="across all depts" />
          <StatCard icon={GraduationCap} label="Students"    accent={ACCENT_GOLD}
            value={statsLoading ? '—' : String(stats?.student_count ?? 0)}
            hint="enrolled in faculty" />
          <StatCard icon={TrendingUp}    label="Avg GPA"     accent={ACCENT_CLAY}
            value={statsLoading ? '—' : (stats?.average_gpa != null ? stats.average_gpa.toFixed(2) : '—')}
            hint="faculty-wide" />
        </section>

        {/* Comparison charts */}
        <BandHeader icon={BarChart3} eyebrow="Band 01" title="Department comparison" />
        <section className="mb-14 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ChartCard
            icon={TrendingUp}
            title="Avg GPA by department"
            loading={deptsLoading}
            empty={departments.every((d) => d.avg_gpa === 0)}
            emptyMessage="No graded students yet."
            hint="Average of all student cumulative GPAs in each dept."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <XAxis dataKey="code" tick={{ fill: C.textBody, fontSize: 12, fontWeight: 600 }} axisLine={{ stroke: C.border }} tickLine={false} />
                <YAxis domain={[0, 4]} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(184, 148, 108, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(v: unknown) => [`${v} GPA`, 'Avg']}
                />
                <Bar dataKey="avg_gpa" radius={[6, 6, 0, 0]}>
                  {departments.map((d) => <Cell key={d.id} fill={gpaAccent(d.avg_gpa).color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            icon={AlertTriangle}
            title="At-risk students by department"
            loading={deptsLoading}
            empty={departments.every((d) => d.at_risk_count === 0)}
            emptyMessage="No at-risk students faculty-wide."
            hint="Counts students with attendance < 75% OR a total grade < 60 in any course."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <XAxis dataKey="code" tick={{ fill: C.textBody, fontSize: 12, fontWeight: 600 }} axisLine={{ stroke: C.border }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(176, 104, 72, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(v: unknown) => [`${v} student${v === 1 ? '' : 's'}`, 'At-risk']}
                />
                <Bar dataKey="at_risk_count" radius={[6, 6, 0, 0]}>
                  {departments.map((d) => <Cell key={d.id} fill={ACCENT_CLAY.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            icon={UserCheck}
            title="Students by department"
            loading={deptsLoading}
            empty={departments.every((d) => d.student_count === 0)}
            emptyMessage="No students yet."
            hint="Headcount of currently enrolled students in each department."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departments} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <XAxis dataKey="code" tick={{ fill: C.textBody, fontSize: 12, fontWeight: 600 }} axisLine={{ stroke: C.border }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: C.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(58, 85, 114, 0.08)' }}
                  contentStyle={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: C.navyDark, fontWeight: 600 }}
                  formatter={(v: unknown) => [`${v} student${v === 1 ? '' : 's'}`, 'Headcount']}
                />
                <Bar dataKey="student_count" radius={[6, 6, 0, 0]}>
                  {departments.map((d) => <Cell key={d.id} fill={ACCENT_NAVY.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </section>

        {/* Department cards */}
        <BandHeader icon={Building2} eyebrow="Band 02" title="Department directory" />
        <section className="mb-12 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {deptsLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[180px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))
          ) : departments.length === 0 ? (
            <div className="col-span-full rounded-2xl p-10 text-center"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
            >
              <BookOpen className="size-7 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
              <p className="text-sm" style={{ color: C.textMuted }}>
                No departments in your faculty yet.
              </p>
            </div>
          ) : (
            departments.map((d) => <DepartmentCard key={d.id} d={d} />)
          )}
        </section>

      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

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
      <div className="mt-4 pt-3 flex items-center gap-2" style={{ borderTop: `1px solid ${C.borderSoft}` }}>
        <span className="h-px w-3" style={{ backgroundColor: accent.color }} />
        <p className="text-[11px] truncate" style={{ color: C.textMuted }}>
          {hint ?? '—'}
        </p>
      </div>
    </div>
  )
}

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

function ChartCard({
  icon: Icon, title, hint, loading, empty, emptyMessage, children,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  title: string
  hint?: string
  loading?: boolean
  empty?: boolean
  emptyMessage?: string
  children: React.ReactNode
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
      <div style={{ height: 200 }}>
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

function DepartmentCard({ d }: { d: DeanDepartmentSummary }) {
  const accent = gpaAccent(d.avg_gpa)
  return (
    <div
      className="rounded-2xl p-5 transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[10px] tracking-[0.25em] uppercase font-semibold px-2 py-0.5 rounded"
            style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
          >
            {d.code}
          </span>
          <span
            className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2 py-0.5 rounded"
            style={{ color: accent.color, backgroundColor: accent.bg }}
            title="Avg GPA"
          >
            GPA {d.avg_gpa.toFixed(2)}
          </span>
        </div>
        {d.at_risk_count > 0 && (
          <span
            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded"
            style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
          >
            <AlertTriangle className="size-3" />
            {d.at_risk_count} at risk
          </span>
        )}
      </div>
      <h3 className="font-serif mb-3" style={{ fontSize: '1.0625rem', lineHeight: 1.2, color: C.navyDark }}>
        {d.name}
      </h3>
      <p className="text-[11px] mb-4" style={{ color: C.textMuted }}>
        Head: {d.head?.name ? <strong style={{ color: C.textBody }}>{d.head.name}</strong> : <em>Vacant</em>}
      </p>
      <div className="grid grid-cols-3 gap-2 pt-3" style={{ borderTop: `1px solid ${C.borderSoft}` }}>
        <Mini label="Students"   value={d.student_count}   />
        <Mini label="Professors" value={d.professor_count} />
        <Mini label="Courses"    value={d.course_count}    />
      </div>
    </div>
  )
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[9px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
        {label}
      </p>
      <p className="font-serif mt-0.5" style={{ fontSize: '1.125rem', lineHeight: 1.1, color: C.navyDark }}>
        {value}
      </p>
    </div>
  )
}

    