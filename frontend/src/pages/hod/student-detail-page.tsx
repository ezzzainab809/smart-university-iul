import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, Mail, AlertCircle, Award, Building2, GraduationCap,
  BookOpen, Calendar,
} from 'lucide-react'
import { useStudentDetail } from '@/hooks/queries/use_hod_queries'
import type { TranscriptCourse } from '@/types'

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

function gpaAccent(gpa: number | null | undefined): Accent {
  if (gpa == null)   return ACCENT_NAVY
  if (gpa >= 3.3)    return ACCENT_SAGE
  if (gpa >= 2.0)    return ACCENT_GOLD
  return ACCENT_CLAY
}

function gradeAccent(letter: string | null): Accent {
  if (!letter) return ACCENT_NAVY
  const c = letter[0]
  if (c === 'A' || c === 'B') return ACCENT_SAGE
  if (c === 'C')              return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function HodStudentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const sid = id ? Number(id) : NaN
  const { data: student, isLoading, isError } = useStudentDetail(sid)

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

  if (isError || !student) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <BackLink />
          <div className="rounded-2xl p-10 text-center mt-6"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <p className="text-sm" style={{ color: C.textMuted }}>
              Student not found in your department.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const fullName = `${student.first_name} ${student.last_name}`.trim() || 'Unknown'
  const initials = `${student.first_name[0] ?? ''}${student.last_name[0] ?? ''}`.toUpperCase() || '—'
  const yearLabel = student.year_level === 5 ? 'Year 5+' : `Year ${student.year_level}`
  const gAccent = gpaAccent(student.transcript.cumulative_gpa)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        <BackLink />

        {/* ─── Profile card ─────────────────────────────────────────── */}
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
              className="size-16 rounded-2xl flex items-center justify-center flex-shrink-0 text-white text-lg font-semibold"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: C.gold }}>
                Student profile
              </p>
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <h1 className="font-serif" style={{ fontSize: 'clamp(1.625rem, 3vw, 2.125rem)', lineHeight: 1.1, color: C.navyDark }}>
                  {fullName}
                </h1>
                <span
                  className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2 py-0.5 rounded"
                  style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
                >
                  {yearLabel}
                </span>
                {student.academic_status && student.academic_status !== 'active' && (
                  <span
                    className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2 py-0.5 rounded"
                    style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.bg }}
                  >
                    {student.academic_status}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]" style={{ color: C.textBody }}>
                <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
                  #{student.student_number}
                </span>
                <span style={{ color: C.border }}>·</span>
                <span>Enrolled {student.enrollment_year}</span>
                {student.department && (
                  <>
                    <span style={{ color: C.border }}>·</span>
                    <span className="flex items-center gap-1">
                      <Building2 className="size-3.5" style={{ color: C.gold }} />
                      {student.department.code}
                    </span>
                  </>
                )}
              </div>
              {student.email && (
                <div className="mt-3 text-[12px]" style={{ color: C.textMuted }}>
                  <a href={`mailto:${student.email}`} className="flex items-center gap-1.5 hover:underline w-fit">
                    <Mail className="size-3.5" />
                    {student.email}
                  </a>
                </div>
              )}
            </div>
            {/* Cumulative GPA pill */}
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-xl flex-shrink-0"
              style={{ backgroundColor: gAccent.bg, color: gAccent.color }}
            >
              <Award className="size-5" />
              <div>
                <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none">
                  Cumulative GPA
                </p>
                <p className="font-serif" style={{ fontSize: '1.5rem', lineHeight: 1.1 }}>
                  {student.transcript.cumulative_gpa.toFixed(2)}
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: C.textBody, opacity: 0.7 }}>
                  {student.transcript.total_credits_earned} / {student.transcript.total_credits_attempted} credits
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* ─── At-risk callout ─────────────────────────────────────── */}
        {student.at_risk && student.at_risk_reasons.length > 0 && (
          <section
            className="mb-10 rounded-2xl p-5"
            style={{
              backgroundColor: ACCENT_CLAY.tint,
              border: `1px solid ${ACCENT_CLAY.bg}`,
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="size-4" style={{ color: ACCENT_CLAY.color }} />
              <p className="text-[10px] tracking-[0.28em] uppercase font-semibold" style={{ color: ACCENT_CLAY.color }}>
                At risk · {student.at_risk_reasons.length} reason{student.at_risk_reasons.length === 1 ? '' : 's'}
              </p>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {student.at_risk_reasons.map((r, i) => (
                <li
                  key={`${r.course_code}-${i}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg"
                  style={{ backgroundColor: '#fff', border: `1px solid ${ACCENT_CLAY.bg}` }}
                >
                  <span
                    className="text-[10px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded flex-shrink-0"
                    style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
                  >
                    {r.course_code}
                  </span>
                  <span className="text-[12px] truncate" style={{ color: C.textBody }}>
                    {r.reason}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ─── Transcript ───────────────────────────────────────────── */}
        <BandHeader icon={GraduationCap} eyebrow="Transcript" title="Academic record" />
        {student.transcript.semesters.length === 0 ? (
          <section
            className="mb-12 rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <BookOpen className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              No completed enrollments yet.
            </p>
          </section>
        ) : (
          <section className="mb-12 space-y-4">
            {student.transcript.semesters.map((sem) => (
              <SemesterCard key={sem.semester} sem={sem} />
            ))}
          </section>
        )}

      </div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function BackLink() {
  return (
    <Link
      to="/students"
      className="inline-flex items-center gap-2 text-[12px] font-semibold transition-colors hover:opacity-70"
      style={{ color: C.navySoft }}
    >
      <ArrowLeft className="size-3.5" />
      Back to student directory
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

function SemesterCard({
  sem,
}: {
  sem: import('@/types').SemesterTranscript
}) {
  const semAccent = gpaAccent(sem.gpa)
  return (
    <div
      className="rounded-2xl p-5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="size-4" style={{ color: C.navySoft }} />
          <h3 className="font-serif" style={{ fontSize: '1.0625rem', lineHeight: 1.2, color: C.navyDark }}>
            {sem.semester}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px]" style={{ color: C.textMuted }}>
          <span>{sem.courses.length} course{sem.courses.length === 1 ? '' : 's'}</span>
          <span style={{ color: C.border }}>·</span>
          <span>{sem.credits_earned} / {sem.credits_attempted} cr</span>
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg"
            style={{ backgroundColor: semAccent.bg, color: semAccent.color }}
          >
            <span className="text-[9px] tracking-[0.22em] uppercase font-semibold">GPA</span>
            <span className="font-serif" style={{ fontSize: '0.95rem', lineHeight: 1 }}>
              {sem.gpa.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {sem.courses.map((c) => (
          <CourseRow key={c.id} c={c} />
        ))}
      </div>
    </div>
  )
}

function CourseRow({ c }: { c: TranscriptCourse }) {
  const accent = gradeAccent(c.grade)
  return (
    <div
      className="rounded-xl px-4 py-3 flex items-center gap-3"
      style={{ backgroundColor: c.in_progress ? ACCENT_NAVY.tint : C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold truncate" style={{ color: C.navyDark }}>
            {c.course_code}
          </p>
          {c.in_progress && (
            <span
              className="text-[9px] tracking-[0.22em] uppercase font-semibold px-1.5 py-0.5 rounded"
              style={{ color: ACCENT_NAVY.color, backgroundColor: '#fff' }}
            >
              In progress
            </span>
          )}
        </div>
        <p className="text-[11px] mt-0.5 truncate" style={{ color: C.textMuted }}>
          {c.course_name} · {c.credits} cr
          {c.total_grade != null && <> · {c.total_grade.toFixed(0)}/100</>}
        </p>
      </div>
      <div
        className="px-2.5 py-1 rounded-lg flex-shrink-0 text-center min-w-[44px]"
        style={{ backgroundColor: accent.bg, color: accent.color }}
      >
        <p className="font-serif font-semibold" style={{ fontSize: '0.95rem', lineHeight: 1 }}>
          {c.grade ?? '—'}
        </p>
      </div>
    </div>
  )
}
