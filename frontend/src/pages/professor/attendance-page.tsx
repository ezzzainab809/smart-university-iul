import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight,
  Clock, Loader2, MapPin, UserCheck, Users, XCircle,
} from 'lucide-react'
import {
  useClassesToday, useSaveAttendance, useSectionRoster,
} from '@/hooks/queries/use-attendance-queries'
import type { AttendanceStatus, AttendanceTodayClass, AttendanceRosterEntry } from '@/types'

// Shared editorial palette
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
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
} as const

type Accent = { color: string; bg: string; tint: string; gradFrom: string; gradTo: string }
const ACCENTS: Accent[] = [
  { color: '#34516e', bg: 'rgba(52, 81, 110, 0.12)',  tint: 'rgba(52, 81, 110, 0.05)',  gradFrom: '#34516e', gradTo: '#4a6987' },
  { color: '#a78462', bg: 'rgba(167, 132, 98, 0.16)', tint: 'rgba(167, 132, 98, 0.06)', gradFrom: '#a78462', gradTo: '#c19f7d' },
  { color: '#778769', bg: 'rgba(119, 135, 105, 0.15)',tint: 'rgba(119, 135, 105, 0.05)',gradFrom: '#778769', gradTo: '#94a585' },
  { color: '#9a6450', bg: 'rgba(154, 100, 80, 0.14)', tint: 'rgba(154, 100, 80, 0.05)', gradFrom: '#9a6450', gradTo: '#b78568' },
]
function accentFor(courseCode: string): Accent {
  const n = courseCode.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return ACCENTS[n % ACCENTS.length] ?? ACCENTS[0]!
}

const AVATAR_ACCENTS: Accent[] = [
  ...ACCENTS,
  { color: '#8a6878', bg: 'rgba(138, 104, 120, 0.14)', tint: 'rgba(138, 104, 120, 0.05)', gradFrom: '#8a6878', gradTo: '#a78498' },
  { color: '#5a7080', bg: 'rgba(90, 112, 128, 0.14)',  tint: 'rgba(90, 112, 128, 0.05)',  gradFrom: '#5a7080', gradTo: '#74899a' },
]
function avatarFor(seed: string | number): Accent {
  const n = typeof seed === 'number' ? seed : seed.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return AVATAR_ACCENTS[n % AVATAR_ACCENTS.length] ?? AVATAR_ACCENTS[0]!
}

const STATUS_THEME: Record<AttendanceStatus, { label: string; bg: string; border: string; text: string; dot: string }> = {
  present: { label: 'Present',  bg: '#e3f2e8', border: 'rgba(58, 122, 79, 0.3)',  text: '#2a6c44', dot: '#3a7a4f' },
  absent:  { label: 'Absent',   bg: '#fde8e5', border: 'rgba(192, 57, 43, 0.3)',  text: '#a32f24', dot: '#c0392b' },
  late:    { label: 'Late',     bg: 'rgba(184, 148, 108, 0.18)', border: 'rgba(184, 148, 108, 0.4)', text: '#866c4d', dot: '#b8946c' },
  excused: { label: 'Excused',  bg: 'rgba(90, 112, 128, 0.14)', border: 'rgba(90, 112, 128, 0.3)', text: '#4a5e6e', dot: '#5a7080' },
}

function todayISO() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function fmtTime(t: string): string { return t.length >= 5 ? t.slice(0, 5) : t }
function initials(first: string, last: string): string {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?'
}
function shiftISO(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function ProfessorAttendancePage() {
  const [date, setDate] = useState<string>(todayISO())
  const [activeSection, setActiveSection] = useState<AttendanceTodayClass | null>(null)
  const { data: classes = [], isLoading } = useClassesToday(date)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-8 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
              Teaching · Attendance
            </p>
            <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
              Take Attendance
            </h1>
            <p className="text-sm" style={{ color: C.textBody }}>
              Classes you teach on this date. Tap any card to mark attendance.
            </p>
          </div>

          <DatePicker
            value={date}
            onChange={(v) => { setDate(v); setActiveSection(null) }}
          />
        </header>

        {activeSection ? (
          <RosterPanel
            klass={activeSection}
            date={date}
            onBack={() => setActiveSection(null)}
          />
        ) : isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-56 rounded-2xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
            ))}
          </div>
        ) : classes.length === 0 ? (
          <EmptyState date={date} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {classes.map((c) => (
              <ClassCard key={`${c.section_id}-${c.start_time}`} klass={c} onPick={() => setActiveSection(c)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Date picker ─────────────────────────────────────────────────────────────

function DatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const today = todayISO()
  const isToday = value === today

  // Parse as local-date by appending T00:00 so the weekday isn't shifted by TZ.
  const d = new Date(value + 'T00:00:00')
  const weekday = d.toLocaleDateString(undefined, { weekday: 'long' })
  const dateLabel = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

  const openPicker = () => {
    const el = inputRef.current
    if (!el) return
    // Modern browsers: showPicker() opens the native calendar reliably.
    if (typeof el.showPicker === 'function') el.showPicker()
    else el.click()
  }

  return (
    <div className="text-right">
      <p className="text-[10px] tracking-[0.25em] uppercase font-semibold mb-2" style={{ color: C.gold }}>
        Session Date
      </p>
      <div
        className="inline-flex items-stretch rounded-xl overflow-hidden"
        style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
      >
        <button
          type="button"
          onClick={() => onChange(shiftISO(value, -1))}
          className="px-2.5 transition-colors hover:bg-black/[0.04]"
          style={{ color: C.navySoft }}
          title="Previous day"
        >
          <ChevronLeft className="size-4" />
        </button>

        <button
          type="button"
          onClick={openPicker}
          className="px-4 py-2 flex items-center gap-2.5 text-left border-x transition-colors hover:bg-black/[0.02]"
          style={{ borderColor: C.borderSoft }}
        >
          <div
            className="size-9 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${C.gold}, #d4b08a)`,
              color: '#ffffff',
              boxShadow: '0 4px 10px -3px rgba(184, 148, 108, 0.5)',
            }}
          >
            <CalendarDays className="size-4" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: C.gold }}>
              {weekday}
            </p>
            <p className="font-serif text-sm" style={{ color: C.navyDark }}>
              {dateLabel}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChange(shiftISO(value, 1))}
          className="px-2.5 transition-colors hover:bg-black/[0.04]"
          style={{ color: C.navySoft }}
          title="Next day"
        >
          <ChevronRight className="size-4" />
        </button>

        {/* Hidden native input — the formatted button above triggers it. */}
        <input
          ref={inputRef}
          type="date"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      {/* Quick "Today" reset, only when not on today */}
      <div className="mt-1.5 h-4">
        {!isToday && (
          <button
            type="button"
            onClick={() => onChange(today)}
            className="text-[10px] tracking-[0.2em] uppercase font-semibold hover:underline"
            style={{ color: C.gold }}
          >
            Jump to today
          </button>
        )}
      </div>
    </div>
  )
}

// ── Class card (selectable) ─────────────────────────────────────────────────

function ClassCard({ klass, onPick }: { klass: AttendanceTodayClass; onPick: () => void }) {
  const accent = accentFor(klass.course_code)
  return (
    <button
      type="button"
      onClick={onPick}
      className="group text-left rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)',
      }}
    >
      {/* Top accent bar */}
      <div
        aria-hidden
        className="h-1 transition-all duration-200 group-hover:h-1.5"
        style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }}
      />

      <div className="p-5">
        {/* Header: icon + section pill */}
        <div className="flex items-start justify-between mb-4">
          <div
            className="size-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105"
            style={{
              background: `linear-gradient(135deg, ${accent.gradFrom}, ${accent.gradTo})`,
              color: '#ffffff',
              boxShadow: `0 6px 16px -4px ${accent.color}55`,
            }}
          >
            <UserCheck className="size-5" />
          </div>
          <span
            className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2.5 py-1 rounded-full"
            style={{ backgroundColor: accent.bg, color: accent.color }}
          >
            Sec {klass.section_code}
          </span>
        </div>

        {/* Code + name */}
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: accent.color }}>
          {klass.course_code}
        </p>
        <h3 className="font-serif mb-3" style={{ fontSize: '1.125rem', lineHeight: 1.2, color: C.navyDark }}>
          {klass.course_name}
        </h3>

        {/* Meta chips */}
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] mb-4" style={{ color: C.textBody }}>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" style={{ color: accent.color }} />
            {fmtTime(klass.start_time)} – {fmtTime(klass.end_time)}
          </span>
          {(klass.room || klass.building) && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" style={{ color: accent.color }} />
              {[klass.room, klass.building].filter(Boolean).join(' · ')}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" style={{ color: accent.color }} />
            {klass.enrolled_count} enrolled
          </span>
        </div>

        {/* CTA */}
        <div
          className="flex items-center justify-between pt-3"
          style={{ borderTop: `1px solid ${C.borderSoft}` }}
        >
          <span className="text-xs font-semibold" style={{ color: accent.color }}>
            Tap to mark attendance
          </span>
          <ArrowUpRight
            className="size-4 transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1"
            style={{ color: accent.color }}
          />
        </div>
      </div>
    </button>
  )
}

// ── Roster panel ────────────────────────────────────────────────────────────

function RosterPanel({
  klass, date, onBack,
}: { klass: AttendanceTodayClass; date: string; onBack: () => void }) {
  const { data, isLoading } = useSectionRoster(klass.section_id, date)
  const saveMut = useSaveAttendance()
  const [draft, setDraft] = useState<Record<number, AttendanceStatus>>({})
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const accent = accentFor(klass.course_code)

  useEffect(() => {
    if (data) {
      const init: Record<number, AttendanceStatus> = {}
      for (const s of data.students) init[s.enrollment_id] = s.status
      setDraft(init)
      setSavedAt(null)
    }
  }, [data])

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 }
    for (const s of Object.values(draft)) c[s]++
    return c
  }, [draft])
  const total = Object.keys(draft).length
  const attending = counts.present + counts.late

  const setAll = (status: AttendanceStatus) => {
    if (!data) return
    const next: Record<number, AttendanceStatus> = {}
    for (const s of data.students) next[s.enrollment_id] = status
    setDraft(next)
  }

  const handleSave = async () => {
    if (!data) return
    const entries = Object.entries(draft).map(([eid, status]) => ({
      enrollment_id: Number(eid),
      status,
    }))
    await saveMut.mutateAsync({
      sectionId: klass.section_id,
      payload: { session_date: date, entries },
    })
    setSavedAt(new Date().toLocaleTimeString())
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 mb-4 text-[10px] tracking-[0.25em] uppercase font-semibold hover:underline"
        style={{ color: C.gold }}
      >
        <ArrowLeft className="size-3.5" />
        Back to today's classes
      </button>

      {/* Header card */}
      <div
        className="rounded-2xl overflow-hidden mb-4"
        style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)' }}
      >
        <div
          aria-hidden
          className="h-1.5"
          style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }}
        />
        <div className="p-5">
          <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
            <div className="min-w-0">
              <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: accent.color }}>
                {klass.course_code} · Sec {klass.section_code}
              </p>
              <h2 className="font-serif mb-1.5" style={{ fontSize: '1.5rem', lineHeight: 1.2, color: C.navyDark }}>
                {klass.course_name}
              </h2>
              <p className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: C.textMuted }}>
                <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" />{date}</span>
                <span className="inline-flex items-center gap-1"><Clock className="size-3" />{fmtTime(klass.start_time)} – {fmtTime(klass.end_time)}</span>
                {(klass.room || klass.building) && (
                  <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{[klass.room, klass.building].filter(Boolean).join(' · ')}</span>
                )}
              </p>
            </div>

            {/* Attending count */}
            <div className="text-right">
              <p className="font-serif" style={{ fontSize: '2rem', lineHeight: 1, color: C.navyDark }}>
                {attending}<span className="text-lg" style={{ color: C.textMuted }}> / {total}</span>
              </p>
              <p className="text-[10px] tracking-[0.25em] uppercase mt-1" style={{ color: C.gold }}>
                attending
              </p>
            </div>
          </div>

          {/* Status counts */}
          {total > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <CountChip status="present" count={counts.present} />
              <CountChip status="absent" count={counts.absent} />
              <CountChip status="late" count={counts.late} />
              <CountChip status="excused" count={counts.excused} />
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setAll('present')}
              className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors hover:opacity-90"
              style={{ background: STATUS_THEME.present.bg, color: STATUS_THEME.present.text, border: `1px solid ${STATUS_THEME.present.border}` }}
            >
              Mark all present
            </button>
            <button
              onClick={() => setAll('absent')}
              className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors hover:opacity-90"
              style={{ background: STATUS_THEME.absent.bg, color: STATUS_THEME.absent.text, border: `1px solid ${STATUS_THEME.absent.border}` }}
            >
              Mark all absent
            </button>
            <div className="flex-1" />
            {savedAt && (
              <span className="text-[11px] inline-flex items-center gap-1.5" style={{ color: STATUS_THEME.present.text }}>
                <CheckCircle2 className="size-3.5" /> Saved at {savedAt}
              </span>
            )}
            <button
              onClick={() => void handleSave()}
              disabled={saveMut.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-all hover:shadow-md disabled:opacity-60"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              {saveMut.isPending && <Loader2 className="size-4 animate-spin" />}
              Save Attendance
            </button>
          </div>
        </div>
      </div>

      {/* Roster */}
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
          ))}
        </div>
      ) : !data || data.students.length === 0 ? (
        <div className="py-12 text-center rounded-2xl" style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}>
          <Users className="size-7 mx-auto mb-2" style={{ color: C.navySoft }} />
          <p className="text-sm font-semibold" style={{ color: C.navyDark }}>No students enrolled in this section.</p>
        </div>
      ) : (
        <div
          className="rounded-2xl overflow-hidden"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
        >
          {data.students.map((s, i) => (
            <StudentRow
              key={s.enrollment_id}
              s={s}
              status={draft[s.enrollment_id] ?? 'present'}
              onSet={(status) => setDraft((p) => ({ ...p, [s.enrollment_id]: status }))}
              isLast={i === data.students.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function CountChip({ status, count }: { status: AttendanceStatus; count: number }) {
  const t = STATUS_THEME[status]
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
      style={{ backgroundColor: t.bg, color: t.text }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: t.dot }} />
      {count} {t.label.toLowerCase()}
    </span>
  )
}

// ── Student row ─────────────────────────────────────────────────────────────

function StudentRow({
  s, status, onSet, isLast,
}: {
  s: AttendanceRosterEntry
  status: AttendanceStatus
  onSet: (s: AttendanceStatus) => void
  isLast: boolean
}) {
  const accent = avatarFor(s.student_id ?? s.student_number ?? s.enrollment_id)
  return (
    <div
      className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-black/[0.015]"
      style={{ borderBottom: isLast ? 'none' : `1px solid ${C.borderSoft}` }}
    >
      {/* Avatar */}
      <div
        className="size-10 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0"
        style={{
          background: `linear-gradient(135deg, ${accent.gradFrom}, ${accent.gradTo})`,
          boxShadow: `0 2px 8px -2px ${accent.color}33`,
        }}
      >
        {initials(s.first_name, s.last_name)}
      </div>

      {/* Name + id */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: C.navyDark }}>
          {s.first_name} {s.last_name}
        </p>
        <p className="text-[11px] font-mono mt-0.5" style={{ color: C.textMuted }}>{s.student_number}</p>
      </div>

      {/* Status buttons */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((opt) => {
          const t = STATUS_THEME[opt]
          const active = status === opt
          return (
            <button
              key={opt}
              onClick={() => onSet(opt)}
              className="text-[10px] tracking-[0.15em] uppercase px-2.5 py-1.5 rounded-lg font-semibold transition-all"
              style={active
                ? { background: t.bg, color: t.text, border: `1px solid ${t.border}`, boxShadow: `inset 0 0 0 1px ${t.border}` }
                : { background: 'transparent', color: C.textMuted, border: `1px solid ${C.borderSoft}` }}
            >
              {t.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function EmptyState({ date }: { date: string }) {
  return (
    <div className="py-16 text-center rounded-2xl" style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}>
      <XCircle className="size-8 mx-auto mb-3" style={{ color: C.navySoft }} />
      <p className="text-sm font-semibold" style={{ color: C.navyDark }}>
        No scheduled classes on {date}.
      </p>
      <p className="text-xs mt-1" style={{ color: C.textMuted }}>
        Pick another date if you're entering back-dated attendance.
      </p>
    </div>
  )
}
