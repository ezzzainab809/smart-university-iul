import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, BookOpen, Users as UsersIcon, Calendar, MapPin,
  GraduationCap, AlertCircle, CheckCircle,
} from 'lucide-react'
import { useCourseDetail } from '@/hooks/queries/use_hod_queries'
import type { HodCourseRosterEntry, HodCourseSectionFull } from '@/types'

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

function fmtTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}
function gradeAccent(letter: string | null): Accent {
  if (!letter) return ACCENT_NAVY
  const c = letter[0]
  if (c === 'A' || c === 'B') return ACCENT_SAGE
  if (c === 'C')              return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function HodCourseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const cid = id ? Number(id) : NaN
  const { data: course, isLoading, isError } = useCourseDetail(cid)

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
  if (isError || !course) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <BackLink />
          <div className="rounded-2xl p-10 text-center mt-6"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <p className="text-sm" style={{ color: C.textMuted }}>
              Course not found in your department.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        <BackLink />

        {/* Header */}
        <header
          className="mt-6 mb-8 rounded-2xl p-6"
          style={{
            backgroundColor: C.bgCard,
            border: `1px solid ${C.border}`,
            boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)',
          }}
        >
          <div className="flex items-start gap-5 flex-wrap">
            <div
              className="size-16 rounded-2xl flex items-center justify-center flex-shrink-0 text-white"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              <BookOpen className="size-7" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: C.gold }}>
                Course profile
              </p>
              <div className="flex items-baseline gap-3 flex-wrap mb-2">
                <h1 className="font-serif" style={{ fontSize: 'clamp(1.625rem, 3vw, 2.125rem)', lineHeight: 1.1, color: C.navyDark }}>
                  {course.code}
                </h1>
                <span className="text-[12px]" style={{ color: C.textMuted }}>{course.credits} credits</span>
                {!course.is_active && (
                  <span
                    className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2 py-0.5 rounded"
                    style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
                  >
                    Inactive
                  </span>
                )}
              </div>
              <h2 className="font-serif mb-3" style={{ fontSize: '1.125rem', lineHeight: 1.3, color: C.textBody }}>
                {course.name}
              </h2>
              {course.description && (
                <p className="text-[13px] mb-3" style={{ color: C.textBody }}>
                  {course.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px]" style={{ color: C.textMuted }}>
                {course.instructor ? (
                  <Link
                    to={`/professors/${course.instructor.id}`}
                    className="flex items-center gap-1.5 hover:underline"
                    style={{ color: C.navySoft, fontWeight: 600 }}
                  >
                    <GraduationCap className="size-3.5" />
                    {course.instructor.title?.startsWith('Dr.') || course.instructor.title?.startsWith('Prof.')
                      ? course.instructor.title
                      : `Dr. ${course.instructor.name}`}
                  </Link>
                ) : (
                  <span style={{ fontStyle: 'italic' }}>No instructor assigned</span>
                )}
                {course.offered_seasons.length > 0 && (
                  <>
                    <span style={{ color: C.border }}>·</span>
                    <span>Offered: {course.offered_seasons.join(', ')}</span>
                  </>
                )}
                {course.semester && (
                  <>
                    <span style={{ color: C.border }}>·</span>
                    <span>Current: {course.semester}</span>
                  </>
                )}
              </div>
            </div>
            {/* Pass rate pill */}
            {course.stats.pass_rate != null && (
              <div
                className="flex items-center gap-3 px-4 py-3 rounded-xl flex-shrink-0"
                style={{
                  backgroundColor:
                    course.stats.pass_rate >= 80 ? ACCENT_SAGE.bg
                    : course.stats.pass_rate >= 60 ? ACCENT_GOLD.bg
                    : ACCENT_CLAY.bg,
                  color:
                    course.stats.pass_rate >= 80 ? ACCENT_SAGE.color
                    : course.stats.pass_rate >= 60 ? ACCENT_GOLD.color
                    : ACCENT_CLAY.color,
                }}
              >
                <CheckCircle className="size-5" />
                <div>
                  <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none">
                    Pass rate
                  </p>
                  <p className="font-serif" style={{ fontSize: '1.5rem', lineHeight: 1.1 }}>
                    {course.stats.pass_rate.toFixed(0)}%
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ opacity: 0.7 }}>
                    {course.stats.completed_count} completed
                  </p>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Sections */}
        <BandHeader icon={Calendar} eyebrow="Sections" title={`This semester · ${course.semester ?? '—'}`} />
        <section
          className="mb-10 rounded-2xl p-6"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
        >
          {course.sections.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: C.textMuted }}>
              No sections offered this semester.
            </p>
          ) : (
            <div className="space-y-3">
              {course.sections.map((s) => <SectionCard key={s.section_id} s={s} />)}
            </div>
          )}
        </section>

        {/* Roster */}
        <BandHeader icon={UsersIcon} eyebrow="Roster" title={`${course.roster.length} student${course.roster.length === 1 ? '' : 's'} this semester`} />
        <section className="mb-12">
          {course.roster.length === 0 ? (
            <div className="rounded-2xl p-10 text-center"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
            >
              <UsersIcon className="size-7 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
              <p className="text-sm" style={{ color: C.textMuted }}>
                No students enrolled this semester.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {course.roster.map((r) => <RosterRow key={r.student_id} r={r} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function BackLink() {
  return (
    <Link
      to="/courses"
      className="inline-flex items-center gap-2 text-[12px] font-semibold transition-colors hover:opacity-70"
      style={{ color: C.navySoft }}
    >
      <ArrowLeft className="size-3.5" />
      Back to course catalog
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

function SectionCard({ s }: { s: HodCourseSectionFull }) {
  const fillPct = s.capacity > 0 ? Math.min(100, (s.enrolled_count / s.capacity) * 100) : 0
  return (
    <div
      className="rounded-xl p-4"
      style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
    >
      <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span
            className="text-[11px] tracking-[0.22em] uppercase font-semibold px-2 py-0.5 rounded"
            style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
          >
            Sec {s.section_code}
          </span>
          {s.instructor_name && (
            <span className="text-[12px]" style={{ color: C.textBody }}>
              {s.instructor_name}
            </span>
          )}
        </div>
        <span className="text-[11px]" style={{ color: C.textMuted }}>
          {s.enrolled_count} / {s.capacity} enrolled
        </span>
      </div>
      <div className="h-1 rounded-full mb-3 overflow-hidden" style={{ backgroundColor: C.borderSoft }}>
        <div
          className="h-full transition-all"
          style={{
            width: `${fillPct}%`,
            backgroundColor: fillPct >= 90 ? ACCENT_CLAY.color : fillPct >= 60 ? ACCENT_GOLD.color : ACCENT_SAGE.color,
          }}
        />
      </div>
      {s.schedule.length === 0 ? (
        <p className="text-[11px]" style={{ color: C.textMuted, fontStyle: 'italic' }}>
          No schedule set yet.
        </p>
      ) : (
        <div className="space-y-1">
          {s.schedule.map((e, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]" style={{ color: C.textBody }}>
              <Calendar className="size-3" style={{ color: C.navySoft }} />
              <span className="font-semibold w-16">{e.day_of_week}</span>
              <span>{fmtTime(e.start_time)} – {fmtTime(e.end_time)}</span>
              {(e.room || e.building) && (
                <>
                  <span style={{ color: C.border }}>·</span>
                  <MapPin className="size-3" style={{ color: C.textMuted }} />
                  <span>{[e.building, e.room].filter(Boolean).join(' · ')}</span>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function RosterRow({ r }: { r: HodCourseRosterEntry }) {
  const initials = `${r.first_name[0] ?? ''}${r.last_name[0] ?? ''}`.toUpperCase()
  const accent = gradeAccent(r.grade_letter)
  return (
    <Link
      to={`/students/${r.student_id}`}
      className="group block rounded-xl p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-md"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
    >
      <div className="flex items-center gap-3">
        <div
          className="size-10 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-xs font-semibold"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[13px] font-semibold truncate" style={{ color: C.navyDark }}>
              {r.first_name} {r.last_name}
            </p>
            <span
              className="text-[9px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
              style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
            >
              Y{r.year_level === 5 ? '5+' : r.year_level}
            </span>
            {r.at_risk && (
              <span
                className="flex items-center gap-1 text-[9px] font-semibold px-1.5 py-0.5 rounded"
                style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
              >
                <AlertCircle className="size-2.5" />
                at risk
              </span>
            )}
          </div>
          <p className="text-[10px] mt-0.5" style={{ color: C.textMuted }}>
            #{r.student_number} · Sec {r.section_code}
            {r.attendance_pct != null && <> · att {r.attendance_pct.toFixed(0)}%</>}
            {r.total_grade != null && <> · {r.total_grade.toFixed(0)}/100</>}
          </p>
        </div>
        <div
          className="px-2 py-1 rounded-lg flex-shrink-0 text-center min-w-[36px]"
          style={{ backgroundColor: accent.bg, color: accent.color }}
        >
          <p className="font-serif font-semibold" style={{ fontSize: '0.85rem', lineHeight: 1 }}>
            {r.grade_letter ?? '—'}
          </p>
        </div>
      </div>
    </Link>
  )
}
