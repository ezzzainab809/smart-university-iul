import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isAxiosError } from 'axios'
import {
  ArrowUpRight, BookOpen, CircleAlert, Loader2, Megaphone, X,
} from 'lucide-react'
import {
  useProfessorCourses,
  useCreateProfessorAnnouncement,
} from '@/hooks/queries/use-professor-queries'
import type {
  ProfessorCourse, AnnouncementPayload, AnnouncementPriority,
} from '@/types'

// Shared editorial palette (matches dashboard + AI page)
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
  success: '#3a7a4f',
} as const

type Accent = { color: string; bg: string; tint: string; gradFrom: string; gradTo: string }
const ACCENT_NAVY: Accent = { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)',  tint: 'rgba(58, 85, 114, 0.04)',  gradFrom: '#3a5572', gradTo: '#5a7593' }
const ACCENT_GOLD: Accent = { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.06)', gradFrom: '#b8946c', gradTo: '#d4b08a' }
const ACCENT_SAGE: Accent = { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.05)', gradFrom: '#7a8b6e', gradTo: '#97a98b' }
const ACCENT_CLAY: Accent = { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)',  tint: 'rgba(176, 104, 72, 0.05)',  gradFrom: '#b06848', gradTo: '#c98669' }
const ACCENTS: Accent[] = [ACCENT_NAVY, ACCENT_GOLD, ACCENT_SAGE, ACCENT_CLAY]

function pickAccent(i: number): Accent {
  return ACCENTS[i % ACCENTS.length] ?? ACCENT_NAVY
}

function apiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return `${err.response?.status}: ${detail}`
    if (err.response?.status === 401) return '401: Your session expired — sign out and back in.'
    if (err.response?.status === 403) return '403: Not authorized as professor.'
    return err.message
  }
  if (err instanceof Error) return err.message
  return 'Unknown error.'
}

export default function ProfessorCoursesPage() {
  const { data: courses = [], isLoading, isError, error } = useProfessorCourses()
  const [announceCourse, setAnnounceCourse] = useState<ProfessorCourse | null>(null)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-10">
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
            Teaching · Current semester
          </p>
          <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
            My Courses
          </h1>
          <p className="text-sm" style={{ color: C.textBody }}>
            Courses you're teaching this semester. Click any to view the roster, or use the megaphone to send an announcement.
          </p>
        </header>

        {/* Error */}
        {isError && (
          <div
            className="mb-6 p-4 rounded-xl flex items-start gap-3"
            style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}
          >
            <CircleAlert className="size-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-red-800">
              <p className="font-semibold mb-0.5">Couldn't load courses</p>
              <p className="text-xs">{apiErrorMessage(error)}</p>
            </div>
          </div>
        )}

        {/* Loading / Empty / Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-2xl h-56 animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }}
              />
            ))}
          </div>
        ) : !isError && courses.length === 0 ? (
          <div
            className="py-16 text-center rounded-2xl"
            style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}
          >
            <BookOpen className="size-8 mx-auto mb-3" style={{ color: C.navySoft }} />
            <p className="text-sm font-semibold" style={{ color: C.navyDark }}>
              No courses to teach this semester.
            </p>
            <p className="text-xs mt-1" style={{ color: C.textMuted }}>
              Either no current semester is set, or no sections have been assigned to you.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((c, i) => (
              <CourseCard
                key={c.id}
                course={c}
                accent={pickAccent(i)}
                onAnnounce={() => setAnnounceCourse(c)}
              />
            ))}
          </div>
        )}
      </div>

      {announceCourse && (
        <CreateCourseAnnouncementDialog
          course={announceCourse}
          onClose={() => setAnnounceCourse(null)}
        />
      )}
    </div>
  )
}

// ── Course card ─────────────────────────────────────────────────────────────

function CourseCard({
  course, accent, onAnnounce,
}: { course: ProfessorCourse; accent: Accent; onAnnounce: () => void }) {
  const season = course.offered_seasons.join(' · ')
  return (
    <div
      className="group relative rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)',
      }}
    >
      {/* Top accent bar — grows on hover */}
      <div
        aria-hidden
        className="h-1 transition-all duration-200 group-hover:h-1.5"
        style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }}
      />

      {/* Floating announce button — sits above the link */}
      <button
        type="button"
        onClick={onAnnounce}
        title="Send course announcement"
        className="absolute top-4 right-4 size-9 rounded-lg flex items-center justify-center z-10 transition-all hover:scale-105"
        style={{
          backgroundColor: accent.bg,
          color: accent.color,
          boxShadow: `inset 0 0 0 1px ${accent.bg}`,
        }}
      >
        <Megaphone className="size-4" />
      </button>

      <Link
        to={`/courses/${course.id}/students?semester=${encodeURIComponent(course.offered_seasons[0] ?? '')}`}
        className="block p-5"
      >
        {/* Icon tile */}
        <div
          className="size-12 rounded-xl flex items-center justify-center mb-5 transition-transform group-hover:scale-105"
          style={{
            background: `linear-gradient(135deg, ${accent.gradFrom}, ${accent.gradTo})`,
            color: '#ffffff',
            boxShadow: `0 6px 16px -4px ${accent.bg}`,
          }}
        >
          <BookOpen className="size-5" />
        </div>

        {/* Code + season */}
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-1.5" style={{ color: accent.color }}>
          {course.code}{season ? ` · ${season}` : ''}
        </p>

        {/* Name */}
        <h3
          className="font-serif mb-2.5"
          style={{ fontSize: '1.25rem', lineHeight: 1.2, color: C.navyDark }}
        >
          {course.name}
        </h3>

        {/* Description */}
        {course.description && (
          <p className="text-xs line-clamp-2 mb-4" style={{ color: C.textMuted }}>
            {course.description}
          </p>
        )}

        {/* Stats row */}
        <div className="flex items-center gap-3 text-xs mb-4" style={{ color: C.textBody }}>
          <span
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md font-medium"
            style={{ backgroundColor: accent.tint, color: accent.color }}
          >
            {course.credits} {course.credits === 1 ? 'credit' : 'credits'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: course.is_active ? C.success : C.textMuted }}
            />
            {course.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>

        {/* CTA */}
        <div
          className="flex items-center justify-between pt-3"
          style={{ borderTop: `1px solid ${C.borderSoft}` }}
        >
          <span className="text-xs font-semibold" style={{ color: accent.color }}>
            Open roster
          </span>
          <ArrowUpRight
            className="size-4 transition-transform duration-200 group-hover:translate-x-1 group-hover:-translate-y-1"
            style={{ color: accent.color }}
          />
        </div>
      </Link>
    </div>
  )
}

// ── Announcement dialog ───────────────────────────────────────────────────

function CreateCourseAnnouncementDialog({
  course,
  onClose,
}: {
  course: ProfessorCourse
  onClose: () => void
}) {
  const createMut = useCreateProfessorAnnouncement()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [priority, setPriority] = useState<AnnouncementPriority>('normal')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async () => {
    setError(null)
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required.')
      return
    }
    const payload: AnnouncementPayload = {
      title: title.trim(),
      content: content.trim(),
      priority,
      expires_at: null,
      target_roles: ['student'],
      faculty_id: null,
      department_id: null,
      course_id: course.id,
      target_year: null,
    }
    try {
      await createMut.mutateAsync(payload)
      setSuccess(true)
      setTimeout(onClose, 1200)
    } catch (err: unknown) {
      setError(apiErrorMessage(err))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
          <div>
            <h3 className="font-serif text-lg" style={{ color: C.navyDark }}>Send Announcement</h3>
            <p className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              To students in <span className="font-semibold">{course.code} — {course.name}</span>
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-muted"><X className="size-4" /></button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="text-xs font-semibold tracking-wide uppercase" style={{ color: C.textMuted }}>Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Midterm postponed"
              className="mt-1 w-full h-9 rounded-md border border-input px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold tracking-wide uppercase" style={{ color: C.textMuted }}>Message</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="The midterm scheduled for Monday will move to Wednesday at the same time…"
              className="mt-1 w-full rounded-md border border-input px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold tracking-wide uppercase" style={{ color: C.textMuted }}>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
              className="mt-1 w-full h-9 rounded-md border border-input px-3 text-sm bg-white"
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm p-2 rounded-md bg-red-50 text-red-800">
              <CircleAlert className="size-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="text-sm p-2 rounded-md bg-green-50 text-green-800">
              ✓ Announcement sent.
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3" style={{ borderTop: `1px solid ${C.borderSoft}`, backgroundColor: C.bgCardSoft }}>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-input bg-white text-sm hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={createMut.isPending}
            className="h-9 px-4 rounded-md text-sm text-white inline-flex items-center gap-2"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          >
            {createMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Send
          </button>
        </div>
      </div>
    </div>
  )
}
