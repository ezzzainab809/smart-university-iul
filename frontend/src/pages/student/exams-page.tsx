import { useState } from 'react'
import { useExams } from '@/hooks/queries/use-student-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { Clock, MapPin, CalendarCheck2 } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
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
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function daysUntil(date: string) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}
function fmtTime(t: string) {
  const [h, m] = t.split(':')
  return `${h}:${m}`
}
function parseDate(d: string) {
  const [y, mo, day] = d.split('-').map(Number)
  return { month: MONTHS[(mo ?? 1) - 1] ?? '', day: day ?? 0, year: y ?? 0 }
}
function countdown(days: number) {
  if (days < 0) return { label: 'Passed', accent: TEXT_MUTED }
  if (days === 0) return { label: 'Today', accent: RED }
  if (days <= 7) return { label: `${days} day${days > 1 ? 's' : ''}`, accent: RED }
  if (days <= 30) return { label: `${days} days`, accent: GOLD }
  return { label: `${days} days`, accent: GREEN }
}

export default function ExamsPage() {
  const [filter, setFilter] = useState<'all' | 'midterm' | 'final'>('all')
  const { data: exams = [], isLoading } = useExams()

  const filtered = exams
    .filter((e) => filter === 'all' || e.exam_type === filter)
    .sort((a, b) => new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime())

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
            Assessments
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Exam <span className="italic" style={{ color: GOLD }}>Schedule</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Upcoming midterms and finals</p>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 rounded-lg p-1 w-fit mb-6" style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
          {(['all', 'midterm', 'final'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-all"
              style={filter === f
                ? { background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff', boxShadow: '0 2px 8px -3px rgba(31,42,56,0.4)' }
                : { color: TEXT_MUTED, backgroundColor: 'transparent' }}
            >
              {f === 'all' ? 'All' : f === 'midterm' ? 'Midterms' : 'Finals'}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: tint(GREEN, 14), color: GREEN }}>
              <CalendarCheck2 className="size-6" />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No exams scheduled</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>You're clear for now — enjoy the calm.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((e) => {
              const days = daysUntil(e.exam_date)
              const cd = countdown(days)
              const isFinal = e.exam_type === 'final'
              const typeAccent = isFinal ? CLAY : GOLD
              const d = parseDate(e.exam_date)
              return (
                <div
                  key={e.id}
                  className="group relative rounded-2xl overflow-hidden flex items-stretch gap-4 p-4 pl-5 transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(ev) => { ev.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; ev.currentTarget.style.borderColor = tint(cd.accent, 55) }}
                  onMouseLeave={(ev) => { ev.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; ev.currentTarget.style.borderColor = BORDER }}
                >
                  {/* Urgency accent bar */}
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${cd.accent}, ${tint(cd.accent, 60)})` }} />

                  {/* Calendar date tile */}
                  <div
                    className="w-14 rounded-xl overflow-hidden flex-shrink-0 self-center text-center"
                    style={{ border: `1px solid ${BORDER}` }}
                  >
                    <div className="text-[10px] tracking-[0.18em] font-bold py-0.5 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
                      {d.month}
                    </div>
                    <div className="py-1.5 font-serif text-2xl leading-none" style={{ color: NAVY_DARK, backgroundColor: CARD }}>
                      {d.day}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <span className="text-[13px] font-mono font-bold" style={{ color: NAVY }}>{e.course_code}</span>
                      <span
                        className="text-[10px] tracking-[0.12em] uppercase font-bold px-2 py-0.5 rounded-full"
                        style={{ color: typeAccent, backgroundColor: tint(typeAccent, 16) }}
                      >
                        {e.exam_type}
                      </span>
                    </div>
                    <p className="font-serif text-base leading-snug truncate" style={{ color: NAVY_DARK }}>{e.course_name}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs" style={{ color: TEXT_MUTED }}>
                      <span className="flex items-center gap-1.5"><Clock className="size-3.5" style={{ color: NAVY_SOFT }} />{fmtTime(e.start_time)} – {fmtTime(e.end_time)}</span>
                      <span className="flex items-center gap-1.5"><MapPin className="size-3.5" style={{ color: NAVY_SOFT }} />{e.location}</span>
                    </div>
                  </div>

                  {/* Countdown */}
                  <div className="flex flex-col items-center justify-center flex-shrink-0 self-center px-1">
                    <span className="font-serif text-xl leading-none" style={{ color: cd.accent }}>
                      {days > 0 ? days : days === 0 ? '•' : '—'}
                    </span>
                    <span className="text-[9px] tracking-[0.16em] uppercase font-semibold mt-1" style={{ color: cd.accent }}>
                      {days > 0 ? (days === 1 ? 'day' : 'days') : days === 0 ? 'today' : 'passed'}
                    </span>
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
