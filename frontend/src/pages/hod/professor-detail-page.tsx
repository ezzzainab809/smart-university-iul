import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, Mail, MapPin, BookOpen, Calendar, GraduationCap, Building2,
} from 'lucide-react'
import { useProfessorDetail } from '@/hooks/queries/use_hod_queries'
import type { HodProfScheduleEntry } from '@/types'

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

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

function fmtTime(t: string): string {
  // Backend sends HH:MM:SS; trim seconds for display.
  return t.length >= 5 ? t.slice(0, 5) : t
}

export default function HodProfessorDetailPage() {
  const { id } = useParams<{ id: string }>()
  const profId = id ? Number(id) : NaN
  const { data: prof, isLoading, isError } = useProfessorDetail(profId)

  if (isLoading) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="h-[160px] rounded-2xl animate-pulse mb-6"
            style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
          <div className="h-[320px] rounded-2xl animate-pulse"
            style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
        </div>
      </div>
    )
  }

  if (isError || !prof) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <BackLink />
          <div className="rounded-2xl p-10 text-center mt-6"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <p className="text-sm" style={{ color: C.textMuted }}>
              Professor not found in your department.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const fullName = `${prof.first_name ?? ''} ${prof.last_name ?? ''}`.trim() || 'Unknown'
  const initials = `${prof.first_name?.[0] ?? ''}${prof.last_name?.[0] ?? ''}`.toUpperCase() || '—'
  const displayName =
    prof.title?.startsWith('Dr.') || prof.title?.startsWith('Prof.')
      ? prof.title
      : `Dr. ${fullName}`
  const titleSub = prof.title && !prof.title.startsWith('Dr.') && !prof.title.startsWith('Prof.')
    ? prof.title
    : null

  // Schedule grouped by day, ordered.
  const byDay: Record<string, HodProfScheduleEntry[]> = {}
  for (const e of prof.schedule) {
    (byDay[e.day_of_week] ??= []).push(e)
  }
  for (const day of Object.keys(byDay)) {
    byDay[day]?.sort((a, b) => a.start_time.localeCompare(b.start_time))
  }
  const scheduledDays = DAYS.filter((d) => (byDay[d]?.length ?? 0) > 0)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        <BackLink />

        {/* ─── Profile card ─────────────────────────────────────────── */}
        <header
          className="mt-6 mb-10 rounded-2xl p-6"
          style={{
            backgroundColor: C.bgCard,
            border: `1px solid ${C.border}`,
            boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)',
          }}
        >
          <div className="flex items-start gap-5 flex-wrap">
            <div
              className="size-16 rounded-2xl flex items-center justify-center flex-shrink-0 text-white text-lg font-semibold"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: C.gold }}>
                Faculty profile
              </p>
              <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.625rem, 3vw, 2.125rem)', lineHeight: 1.1, color: C.navyDark }}>
                {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]" style={{ color: C.textBody }}>
                {titleSub && (
                  <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
                    {titleSub}
                  </span>
                )}
                {prof.specialization && (
                  <>
                    {titleSub && <span style={{ color: C.border }}>·</span>}
                    <span>{prof.specialization}</span>
                  </>
                )}
                {prof.department && (
                  <>
                    <span style={{ color: C.border }}>·</span>
                    <span className="flex items-center gap-1">
                      <Building2 className="size-3.5" style={{ color: C.gold }} />
                      {prof.department.code}
                    </span>
                  </>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]" style={{ color: C.textMuted }}>
                {prof.email && (
                  <a
                    href={`mailto:${prof.email}`}
                    className="flex items-center gap-1.5 hover:underline"
                  >
                    <Mail className="size-3.5" />
                    {prof.email}
                  </a>
                )}
                {prof.office_location && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="size-3.5" />
                    {prof.office_location}
                  </span>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* ─── Schedule ─────────────────────────────────────────────── */}
        <BandHeader icon={Calendar} eyebrow="Schedule" title={`Teaching · ${prof.semester ?? 'current semester'}`} />
        <section
          className="mb-10 rounded-2xl p-6"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
        >
          {scheduledDays.length === 0 ? (
            <div className="py-8 text-center">
              <Calendar className="size-7 mx-auto mb-2" style={{ color: C.textMuted, opacity: 0.5 }} />
              <p className="text-sm" style={{ color: C.textMuted }}>
                No classes scheduled this semester.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {scheduledDays.map((day) => (
                <DayRow key={day} day={day} entries={byDay[day] ?? []} />
              ))}
            </div>
          )}
        </section>

        {/* ─── Sections ─────────────────────────────────────────────── */}
        <BandHeader icon={GraduationCap} eyebrow="Sections" title="This semester's load" />
        <section
          className="mb-12 rounded-2xl p-6"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
        >
          {prof.sections.length === 0 ? (
            <div className="py-8 text-center">
              <BookOpen className="size-7 mx-auto mb-2" style={{ color: C.textMuted, opacity: 0.5 }} />
              <p className="text-sm" style={{ color: C.textMuted }}>
                No sections assigned for the current semester.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {prof.sections.map((s) => (
                <div
                  key={s.section_id}
                  className="rounded-xl p-4 flex items-center gap-3"
                  style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
                >
                  <div
                    className="size-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: ACCENT_GOLD.bg, color: ACCENT_GOLD.color }}
                  >
                    <BookOpen className="size-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: C.navyDark }}>
                      {s.course_code} · Sec {s.section_code}
                    </p>
                    <p className="text-[11px] mt-0.5 truncate" style={{ color: C.textMuted }}>
                      {s.course_name} · {s.credits} cr
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
                      Enrolled
                    </p>
                    <p className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.1, color: C.navyDark }}>
                      {s.enrolled_count}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function BackLink() {
  return (
    <Link
      to="/professors"
      className="inline-flex items-center gap-2 text-[12px] font-semibold transition-colors hover:opacity-70"
      style={{ color: C.navySoft }}
    >
      <ArrowLeft className="size-3.5" />
      Back to faculty directory
    </Link>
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
          <h2 className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.2, color: C.navyDark }}>
            {title}
          </h2>
        </div>
      </div>
      <span className="h-px flex-1 mb-1.5 max-w-[40%]" style={{ backgroundColor: C.border }} />
    </div>
  )
}

function DayRow({
  day, entries,
}: {
  day: string
  entries: HodProfScheduleEntry[]
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="w-24 flex-shrink-0 pt-2">
        <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
          {day}
        </p>
      </div>
      <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-2">
        {entries.map((e, i) => (
          <div
            key={`${e.course_code}-${e.start_time}-${i}`}
            className="rounded-xl px-4 py-3"
            style={{ backgroundColor: ACCENT_NAVY.tint, border: `1px solid ${C.borderSoft}` }}
          >
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <p className="text-[13px] font-semibold truncate" style={{ color: C.navyDark }}>
                {e.course_code}
              </p>
              <p className="text-[11px] flex-shrink-0" style={{ color: C.navySoft }}>
                {fmtTime(e.start_time)} – {fmtTime(e.end_time)}
              </p>
            </div>
            <p className="text-[11px] truncate" style={{ color: C.textBody }}>
              {e.course_name}
            </p>
            {(e.room || e.building) && (
              <p className="text-[11px] mt-1 flex items-center gap-1" style={{ color: C.textMuted }}>
                <MapPin className="size-3 flex-shrink-0" />
                {[e.building, e.room].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
