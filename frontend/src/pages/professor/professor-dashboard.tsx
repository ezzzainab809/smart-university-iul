import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, BookOpen, CalendarClock, ChevronRight, Clock,
  MapPin, Sparkles, UserCheck, Users, ArrowUpRight, CheckCircle2, Megaphone,
  RefreshCw,
} from 'lucide-react'
import { useProfessorProfile, useProfessorDashboard } from '@/hooks/queries/use-professor-queries'
import type { ProfAtRiskStudent } from '@/types'

// ─── Palette (matches AI assistant page) ────────────────────────────────────
const C = {
  bgPage: 'var(--iul-bg-page)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  sand: 'var(--iul-sand)',
  gold: 'var(--iul-gold)',
  text: 'var(--iul-text)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
  danger: '#c0392b',
  dangerSoft: '#fde8e5',
  success: '#3a7a4f',
  successSoft: '#e3f2e8',
} as const

// Per-action color themes — keep them tonal so they extend the cream + navy +
// gold palette without going off-brand.
type Accent = { color: string; bg: string; tint: string }
const ACCENT_NAVY: Accent = { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)', tint: 'rgba(58, 85, 114, 0.05)' }
const ACCENT_GOLD: Accent = { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.07)' }
const ACCENT_SAGE: Accent = { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.06)' }
const ACCENT_CLAY: Accent = { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)', tint: 'rgba(176, 104, 72, 0.06)' }

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Welcome back'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function relativeTime(ts: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000))
  if (diffSec < 30) return 'just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const min = Math.floor(diffSec / 60)
  if (min < 60) return `${min} min ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  return `${Math.floor(hr / 24)}d ago`
}

export default function ProfessorDashboard() {
  const { data: profile, isLoading: profileLoading } = useProfessorProfile()
  const { data: dash, isLoading: dashLoading, dataUpdatedAt } = useProfessorDashboard()

  const stats = dash?.stats
  const today = dash?.today_classes ?? []
  const atRisk = dash?.at_risk ?? []
  const lastName = profile?.last_name ?? '…'

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

  // Re-render every 30s so "X min ago" stays accurate without a refetch.
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <header className="mb-10 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
              {greeting()} · {dash?.current_semester ?? 'Current semester'}
            </p>
            <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
              Welcome back,{' '}
              <span style={{ color: C.gold }}>
                {profileLoading ? '…' : `Dr. ${lastName}`}
              </span>
            </h1>
            <p className="text-sm" style={{ color: C.textMuted }}>
              {todayLabel}
              {profile?.department?.name && ` · ${profile.department.name}`}
            </p>
          </div>

          {/* Freshness indicator — re-renders every 30s via the `now` tick. */}
          {dataUpdatedAt > 0 && (
            <div className="flex items-center gap-1.5 text-[11px]" style={{ color: C.textMuted }}>
              <RefreshCw className="size-3" />
              <span>Updated {relativeTime(dataUpdatedAt, now)}</span>
            </div>
          )}
        </header>

        {/* ── Stat grid ────────────────────────────────────────────────── */}
        <section className="mb-10 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            icon={BookOpen}
            label="Courses"
            value={dashLoading ? '—' : String(stats?.courses ?? 0)}
            sub="this semester"
            tone="navy"
          />
          <StatCard
            icon={Users}
            label="Students"
            value={dashLoading ? '—' : String(stats?.students ?? 0)}
            sub="across your courses"
            tone="sage"
          />
          <StatCard
            icon={CheckCircle2}
            label="Avg Attendance"
            value={dashLoading ? '—' : stats?.avg_attendance_pct != null ? `${stats.avg_attendance_pct}%` : '—'}
            sub="overall"
            tone={stats?.avg_attendance_pct != null && stats.avg_attendance_pct < 75 ? 'warning' : 'gold'}
            progress={stats?.avg_attendance_pct ?? null}
          />
          <StatCard
            icon={AlertTriangle}
            label="At Risk"
            value={dashLoading ? '—' : String(atRisk.length)}
            sub={atRisk.length === 0 ? 'none — all healthy' : 'need attention'}
            tone={atRisk.length > 0 ? 'danger' : 'success'}
          />
        </section>

        {/* ── Quick actions (full-width 4-up) ──────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={Sparkles} label="Quick actions" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <QuickAction
              to="/attendance"
              icon={UserCheck}
              label="Take attendance"
              hint="Mark today's session"
              accent={ACCENT_NAVY}
            />
            <QuickAction
              to="/exams"
              icon={CalendarClock}
              label="Enter grades"
              hint="Per-exam grade entry"
              accent={ACCENT_GOLD}
            />
            <QuickAction
              to="/materials"
              icon={BookOpen}
              label="Upload materials"
              hint="Share a PDF with students"
              accent={ACCENT_SAGE}
            />
            <QuickAction
              to="/assistant"
              icon={Megaphone}
              label="Send an announcement"
              hint="Via AI assistant"
              accent={ACCENT_CLAY}
            />
          </div>
        </section>

        {/* ── Today's classes (full-width) ─────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader
            icon={CalendarClock}
            label={`Today · ${today.length} ${today.length === 1 ? 'class' : 'classes'}`}
          />
          {dashLoading ? (
            <SkeletonBlock />
          ) : today.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No classes today"
              body="You're free of teaching commitments. Use the time for grading or office hours."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {today.map((c) => (
                <ClassCard key={`${c.section_id}-${c.start_time}`} c={c} />
              ))}
            </div>
          )}
        </section>

        {/* ── At-risk students ─────────────────────────────────────────── */}
        <section>
          <SectionHeader
            icon={AlertTriangle}
            label={`Students at risk${atRisk.length > 0 ? ` · ${atRisk.length}` : ''}`}
            tone={atRisk.length > 0 ? 'danger' : 'normal'}
          />
          {dashLoading ? (
            <SkeletonBlock />
          ) : atRisk.length === 0 ? (
            <div
              className="rounded-xl px-5 py-5 text-sm flex items-center gap-3"
              style={{ backgroundColor: C.successSoft, border: `1px solid rgba(58, 122, 79, 0.2)`, color: C.success }}
            >
              <CheckCircle2 className="size-5 flex-shrink-0" />
              <div>
                <p className="font-semibold">Everyone is on track.</p>
                <p className="text-xs opacity-80">Attendance and grades look healthy across all your courses.</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden" style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}>
              {atRisk.map((s, i) => (
                <AtRiskRow key={`${s.student_id}-${s.course_code}`} s={s} isLast={i === atRisk.length - 1} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

// ─── Stat card ──────────────────────────────────────────────────────────────
// Each stat gets its own thematic tint so the four-up row reads as a coherent
// dashboard glance instead of three muted + one alarmed.
type Tone = 'navy' | 'sage' | 'gold' | 'warning' | 'danger' | 'success'

function StatCard({
  icon: Icon, label, value, sub, tone = 'navy', progress,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  value: string
  sub: string
  tone?: Tone
  /** Optional 0–100 percentage — renders a 2px bar at the bottom of the card. */
  progress?: number | null
}) {
  const iconBg = {
    navy: ACCENT_NAVY.bg,
    sage: ACCENT_SAGE.bg,
    gold: ACCENT_GOLD.bg,
    warning: 'rgba(217, 119, 6, 0.14)',
    danger: C.dangerSoft,
    success: C.successSoft,
  }[tone]
  const iconColor = {
    navy: ACCENT_NAVY.color,
    sage: ACCENT_SAGE.color,
    gold: ACCENT_GOLD.color,
    warning: '#d97706',
    danger: C.danger,
    success: C.success,
  }[tone]
  // Keep informational labels in gold for visual consistency; only alarm/status
  // tones (warning/danger/success) take on their own label color.
  const labelColor = {
    navy: C.gold,
    sage: C.gold,
    gold: C.gold,
    warning: '#d97706',
    danger: C.danger,
    success: C.success,
  }[tone]
  const clamped = progress != null ? Math.max(0, Math.min(100, progress)) : null

  return (
    <div
      className="relative rounded-xl overflow-hidden transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: iconBg, color: iconColor }}>
            <Icon className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: labelColor }}>
              {label}
            </p>
            <p className="font-serif mt-0.5" style={{ fontSize: '1.75rem', lineHeight: 1.1, color: C.navyDark }}>
              {value}
            </p>
            <p className="text-[11px] mt-1 truncate" style={{ color: C.textMuted }}>{sub}</p>
          </div>
        </div>
      </div>

      {/* Micro progress bar — only for cards that pass a `progress` value. */}
      {clamped != null && (
        <div className="absolute left-0 right-0 bottom-0 h-[3px]" style={{ backgroundColor: iconBg }}>
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${clamped}%`, backgroundColor: iconColor }}
          />
        </div>
      )}
    </div>
  )
}

// ─── Section header ─────────────────────────────────────────────────────────
function SectionHeader({
  icon: Icon, label, tone = 'normal',
}: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; tone?: 'normal' | 'danger' }) {
  const color = tone === 'danger' ? C.danger : C.gold
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="size-3.5" style={{ color }} />
      <h2 className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color }}>
        {label}
      </h2>
    </div>
  )
}

// ─── Class card (today) ─────────────────────────────────────────────────────
function ClassCard({ c }: { c: NonNullable<ReturnType<typeof useProfessorDashboard>['data']>['today_classes'][number] }) {
  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-3 transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex flex-col items-center justify-center rounded-lg px-2.5 py-2 flex-shrink-0 min-w-[68px]"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
        >
          <span className="font-serif text-lg leading-none">{c.start_time.slice(0, 5)}</span>
          <span className="text-[9px] tracking-[0.15em] opacity-80 mt-1">to {c.end_time.slice(0, 5)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: C.gold }}>
            {c.course_code} · Sec {c.section_code}
          </p>
          <h3 className="font-serif text-sm leading-snug mt-0.5" style={{ color: C.navyDark }}>
            {c.course_name}
          </h3>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: C.textMuted }}>
        {(c.room || c.building) && (
          <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{[c.room, c.building].filter(Boolean).join(' · ')}</span>
        )}
        <span className="inline-flex items-center gap-1"><Users className="size-3" />{c.enrolled_count} enrolled</span>
      </div>
      <Link
        to="/attendance"
        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white transition-all hover:shadow-md"
        style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
      >
        <UserCheck className="size-3.5" /> Take attendance
      </Link>
    </div>
  )
}

// ─── Quick action row ───────────────────────────────────────────────────────
function QuickAction({
  to, icon: Icon, label, hint, accent,
}: {
  to: string
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  hint: string
  accent: Accent
}) {
  return (
    <Link
      to={to}
      className="group relative flex items-center gap-3 rounded-xl pl-4 pr-3.5 py-3 transition-all hover:-translate-y-1 hover:shadow-lg overflow-hidden"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 1px 2px rgba(31,42,56,0.04)',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = accent.tint }}
      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = C.bgCard }}
    >
      {/* Left accent bar — grows on hover */}
      <span
        aria-hidden
        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r transition-all duration-200 group-hover:top-0 group-hover:bottom-0"
        style={{ backgroundColor: accent.color }}
      />

      {/* Icon tile with themed gradient background */}
      <div
        className="size-10 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105"
        style={{
          background: `linear-gradient(135deg, ${accent.bg}, ${accent.tint})`,
          color: accent.color,
          boxShadow: `inset 0 0 0 1px ${accent.bg}`,
        }}
      >
        <Icon className="size-[18px]" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-tight" style={{ color: C.navyDark }}>{label}</p>
        <p className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>{hint}</p>
      </div>

      <ArrowUpRight
        className="size-4 flex-shrink-0 transition-all duration-200 group-hover:translate-x-1 group-hover:-translate-y-1"
        style={{ color: accent.color }}
      />
    </Link>
  )
}

// ─── Empty state ────────────────────────────────────────────────────────────
function EmptyState({
  icon: Icon, title, body,
}: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; title: string; body: string }) {
  return (
    <div
      className="rounded-xl px-5 py-5 flex items-center gap-4"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.borderSoft}` }}
    >
      <div className="size-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: C.bgCardSoft, color: C.navySoft }}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-sm" style={{ color: C.navyDark }}>{title}</p>
        <p className="text-xs mt-0.5" style={{ color: C.textMuted }}>{body}</p>
      </div>
    </div>
  )
}

function SkeletonBlock() {
  return (
    <div
      className="rounded-xl h-24 animate-pulse"
      style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
    />
  )
}

// ─── At-risk row ────────────────────────────────────────────────────────────
function AtRiskRow({ s, isLast }: { s: ProfAtRiskStudent; isLast: boolean }) {
  const initials = (s.student_name ?? '')
    .split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?'
  return (
    <Link
      to={`/students/${s.student_id}/academic`}
      className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-black/[0.02]"
      style={{ borderBottom: isLast ? 'none' : `1px solid ${C.borderSoft}` }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="size-9 rounded-full flex items-center justify-center text-xs font-semibold text-white flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${C.danger}, #e55a4a)` }}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate" style={{ color: C.navyDark }}>
            {s.student_name}
          </p>
          <p className="text-[11px]" style={{ color: C.textMuted }}>
            {s.course_code} · {s.student_number}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span
          className="text-[11px] font-medium px-2.5 py-1 rounded-full"
          style={{ backgroundColor: C.dangerSoft, color: C.danger }}
        >
          {s.reason}
        </span>
        <ChevronRight className="size-4" style={{ color: C.textMuted }} />
      </div>
    </Link>
  )
}
