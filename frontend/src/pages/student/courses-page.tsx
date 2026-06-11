import { useState, useMemo } from 'react'
import { useCourses } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { BookOpen, GraduationCap, CheckCircle2, Layers, Award, CalendarDays, Search, Clock } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'

// Richer, on-theme accents (the muted --iul-acc-* hues read washed-out on cream,
// so the course/grade colours use stronger jewel tones that still harmonise).
const GREEN = '#3f7355'
const STEEL = '#4d6b80'
const CLAY = '#b06848'
const RED = '#c0392b'

const STATUS_ACCENT: Record<string, { accent: string; label: string }> = {
  enrolled: { accent: 'var(--iul-gold)', label: 'Enrolled' },
  completed: { accent: GREEN, label: 'Completed' },
  dropped: { accent: CLAY, label: 'Dropped' },
  failed: { accent: RED, label: 'Failed' },
}
function statusOf(status: string) {
  return STATUS_ACCENT[status] ?? { accent: NAVY_SOFT, label: status }
}

function gradeAccent(grade: string): string {
  const g = grade[0]
  if (g === 'A') return GREEN
  if (g === 'B') return STEEL
  if (g === 'C') return 'var(--iul-gold)'
  if (g === 'D') return CLAY
  return RED // F
}

const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

export default function CoursesPage() {
  const [filter, setFilter] = useState<'all' | 'enrolled' | 'completed'>('all')
  const [semester, setSemester] = useState<string>('')
  const { data: courses = [], isLoading } = useCourses()

  const filtered = courses.filter((c) => {
    if (filter !== 'all' && c.status !== filter) return false
    if (semester && c.semester !== semester) return false
    return true
  })

  const semesters = useMemo(() => [...new Set(courses.map((c) => c.semester))], [courses])

  const stats = useMemo(() => {
    const enrolled = courses.filter((c) => c.status === 'enrolled').length
    const completed = courses.filter((c) => c.status === 'completed').length
    const creditsEarned = courses
      .filter((c) => c.status === 'completed')
      .reduce((sum, c) => sum + (c.credits ?? 0), 0)
    return { total: courses.length, enrolled, completed, creditsEarned }
  }, [courses])

  const STAT_TILES = [
    { icon: Layers, label: 'Total Courses', value: stats.total, accent: STEEL },
    { icon: GraduationCap, label: 'Enrolled', value: stats.enrolled, accent: GOLD },
    { icon: CheckCircle2, label: 'Completed', value: stats.completed, accent: GREEN },
    { icon: Award, label: 'Credits Earned', value: stats.creditsEarned, accent: GOLD },
  ]

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Academic Record
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            My <span className="italic" style={{ color: GOLD }}>Courses</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Your enrolled and completed courses at IUL</p>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-7">
          {STAT_TILES.map(({ icon: Icon, label, value, accent }) => (
            <div
              key={label}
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
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex gap-1 rounded-lg p-1" style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
            {(['all', 'enrolled', 'completed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-all capitalize"
                style={filter === f
                  ? { background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff', boxShadow: '0 2px 8px -3px rgba(31,42,56,0.4)' }
                  : { color: TEXT_MUTED, backgroundColor: 'transparent' }}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative">
            <CalendarDays className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: TEXT_MUTED }} />
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="text-[13px] rounded-lg pl-8 pr-3 py-2 appearance-none cursor-pointer"
              style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
            >
              <option value="">All Semesters</option>
              {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Course list */}
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <Search className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No courses found</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Try a different filter or semester.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((c) => {
              const st = statusOf(c.status)
              const gradeColor = c.grade ? gradeAccent(c.grade) : null
              return (
                <div
                  key={c.id}
                  className="group relative rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 18px 36px -18px rgba(31,42,56,0.32)'; e.currentTarget.style.borderColor = tint(st.accent, 55) }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
                >
                  {/* Status accent bar */}
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${st.accent}, ${tint(st.accent, 60)})` }} />

                  <div className="flex items-stretch gap-4 p-5 pl-7">
                    {/* Subject avatar */}
                    <div
                      className="size-12 rounded-xl flex items-center justify-center flex-shrink-0 self-start"
                      style={{ backgroundColor: tint(st.accent, 14), color: st.accent, border: `1px solid ${tint(st.accent, 36)}` }}
                    >
                      <BookOpen className="size-5" />
                    </div>

                    {/* Body */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-[13px] font-mono font-bold tracking-wide" style={{ color: NAVY }}>
                          {c.course_code}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-[10px] tracking-[0.1em] uppercase font-bold px-2 py-0.5 rounded-full"
                          style={{ color: st.accent, backgroundColor: tint(st.accent, 16) }}
                        >
                          <span className="size-1.5 rounded-full" style={{ backgroundColor: st.accent }} />
                          {st.label}
                        </span>
                      </div>
                      <h3 className="font-serif text-lg leading-snug mb-2.5 truncate" style={{ color: NAVY_DARK }}>
                        {c.course_name}
                      </h3>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: TEXT_MUTED }}>
                        <span className="flex items-center gap-1.5"><BookOpen className="size-3.5" style={{ color: NAVY_SOFT }} />{c.credits} credits</span>
                        <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" style={{ color: NAVY_SOFT }} />{c.semester}</span>
                      </div>
                    </div>

                    {/* Grade ring / in-progress */}
                    <div className="flex flex-col items-center justify-center flex-shrink-0 self-center">
                      {gradeColor ? (
                        <>
                          <div
                            className="size-12 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: tint(gradeColor, 16), border: `2px solid ${gradeColor}` }}
                          >
                            <span className="text-lg font-bold font-serif leading-none" style={{ color: gradeColor }}>{c.grade}</span>
                          </div>
                          <span className="text-[8px] tracking-[0.18em] uppercase mt-1" style={{ color: TEXT_MUTED }}>Grade</span>
                        </>
                      ) : (
                        <>
                          <div
                            className="size-12 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: tint(GOLD, 14), border: `2px dashed ${tint(GOLD, 55)}` }}
                          >
                            <Clock className="size-5" style={{ color: GOLD }} />
                          </div>
                          <span className="text-[8px] tracking-[0.16em] uppercase mt-1" style={{ color: TEXT_MUTED }}>In&nbsp;progress</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
