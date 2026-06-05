import { useEffect, useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import {
  ArrowUpRight, CalendarClock, CalendarDays, CircleAlert, ClipboardList,
  Clock, Loader2, MapPin, Pencil, Plus, Trash2, X,
} from 'lucide-react'
import {
  useProfessorCourses,
  useProfessorExams,
  useCreateExam,
  useUpdateExam,
  useDeleteExam,
  useExamGradeSheet,
  useSaveExamGrades,
} from '@/hooks/queries/use-professor-queries'
import type {
  ProfessorExam, ProfessorExamCreatePayload, ExamType, ExamGradeEntry,
} from '@/types'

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
  danger: '#c0392b',
  dangerSoft: '#fde8e5',
  success: '#3a7a4f',
} as const

type Accent = { color: string; bg: string; tint: string; gradFrom: string; gradTo: string }
const ACCENTS: Accent[] = [
  { color: '#34516e', bg: 'rgba(52, 81, 110, 0.12)',  tint: 'rgba(52, 81, 110, 0.05)',  gradFrom: '#34516e', gradTo: '#4a6987' },
  { color: '#a78462', bg: 'rgba(167, 132, 98, 0.16)', tint: 'rgba(167, 132, 98, 0.06)', gradFrom: '#a78462', gradTo: '#c19f7d' },
  { color: '#778769', bg: 'rgba(119, 135, 105, 0.15)',tint: 'rgba(119, 135, 105, 0.05)',gradFrom: '#778769', gradTo: '#94a585' },
  { color: '#9a6450', bg: 'rgba(154, 100, 80, 0.14)', tint: 'rgba(154, 100, 80, 0.05)', gradFrom: '#9a6450', gradTo: '#b78568' },
]
function accentFor(code: string): Accent {
  const n = code.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return ACCENTS[n % ACCENTS.length] ?? ACCENTS[0]!
}

// Per-exam-type themes — gradable types get prominent colors; schedule-only get muted.
const EXAM_TYPE_THEME: Record<ExamType, Accent> = {
  midterm:   { gradFrom: '#a78462', gradTo: '#c19f7d', color: '#a78462', bg: 'rgba(167, 132, 98, 0.16)', tint: 'rgba(167, 132, 98, 0.06)' },
  final:     { gradFrom: '#34516e', gradTo: '#4a6987', color: '#34516e', bg: 'rgba(52, 81, 110, 0.12)',  tint: 'rgba(52, 81, 110, 0.05)' },
  quiz:      { gradFrom: '#778769', gradTo: '#94a585', color: '#778769', bg: 'rgba(119, 135, 105, 0.15)',tint: 'rgba(119, 135, 105, 0.05)' },
  practical: { gradFrom: '#9a6450', gradTo: '#b78568', color: '#9a6450', bg: 'rgba(154, 100, 80, 0.14)', tint: 'rgba(154, 100, 80, 0.05)' },
}

const EXAM_TYPE_LABEL: Record<ExamType, string> = {
  midterm: 'Partial',
  final: 'Final',
  quiz: 'Quiz',
  practical: 'Practical',
}

const EXAM_TYPE_HINT: Record<ExamType, string> = {
  midterm: 'Counts toward the Partial grade (out of 30)',
  final: 'Counts toward the Final grade (out of 60)',
  quiz: 'Scheduling only — not part of the grade',
  practical: 'Scheduling only — not part of the grade',
}

function apiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (err.response?.status === 403) return 'Not authorized for this course.'
    return err.message
  }
  if (err instanceof Error) return err.message
  return 'Unknown error.'
}

function fmtTime(t: string): string {
  return t.slice(0, 5)
}
function fmtDate(d: string): string {
  const dt = new Date(d + 'T00:00:00')
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}
function clampScore(raw: string, max: number): string {
  if (raw.trim() === '') return ''
  const num = Number(raw)
  if (Number.isNaN(num)) return ''
  if (num < 0) return '0'
  if (num > max) return String(max)
  return raw
}

export default function ProfessorExamsPage() {
  const { data: exams = [], isLoading, isError, error } = useProfessorExams()
  const deleteMut = useDeleteExam()

  const [formExam, setFormExam] = useState<ProfessorExam | 'new' | null>(null)
  const [gradingExam, setGradingExam] = useState<ProfessorExam | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ProfessorExam | null>(null)

  // Group exams by course code for display
  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; exams: ProfessorExam[] }>()
    for (const e of exams) {
      const key = e.course_code ?? '—'
      if (!map.has(key)) map.set(key, { name: e.course_name ?? '', exams: [] })
      map.get(key)!.exams.push(e)
    }
    return [...map.entries()]
  }, [exams])

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
              Assessment · Current semester
            </p>
            <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: C.navyDark }}>
              Exams
            </h1>
            <p className="text-sm" style={{ color: C.textBody }}>
              Schedule exams for your courses. <strong>Partial</strong> and <strong>Final</strong> exams also hold the grade you enter.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormExam('new')}
            className="h-10 px-4 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 flex-shrink-0 transition-all hover:shadow-md"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          >
            <Plus className="size-4" /> Schedule Exam
          </button>
        </header>

        {/* Error */}
        {isError && (
          <div className="mb-6 p-4 rounded-xl flex items-start gap-3" style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}>
            <CircleAlert className="size-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-red-800">
              <p className="font-semibold mb-0.5">Couldn't load exams</p>
              <p className="text-xs">{apiErrorMessage(error)}</p>
            </div>
          </div>
        )}

        {/* Loading / Empty / List */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-40 rounded-2xl animate-pulse" style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.borderSoft}` }} />
            ))}
          </div>
        ) : exams.length === 0 ? (
          <div className="py-16 text-center rounded-2xl" style={{ backgroundColor: C.bgCard, border: `1px dashed ${C.border}` }}>
            <CalendarClock className="size-8 mx-auto mb-3" style={{ color: C.navySoft }} />
            <p className="text-sm font-semibold" style={{ color: C.navyDark }}>No exams scheduled yet.</p>
            <p className="text-xs mt-1" style={{ color: C.textMuted }}>
              Click "Schedule Exam" to add the partial or final exam for one of your courses.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(([code, { name, exams: courseExams }]) => (
              <CourseGroup
                key={code}
                code={code}
                name={name}
                exams={courseExams}
                onEdit={(e) => setFormExam(e)}
                onGrade={(e) => setGradingExam(e)}
                onDelete={(e) => setConfirmDelete(e)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Dialogs */}
      {formExam && (
        <ExamFormDialog
          exam={formExam === 'new' ? null : formExam}
          onClose={() => setFormExam(null)}
        />
      )}
      {gradingExam && (
        <ExamGradesDialog exam={gradingExam} onClose={() => setGradingExam(null)} />
      )}
      {confirmDelete && (
        <ConfirmDeleteDialog
          exam={confirmDelete}
          pending={deleteMut.isPending}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            await deleteMut.mutateAsync(confirmDelete.id)
            setConfirmDelete(null)
          }}
        />
      )}
    </div>
  )
}

// ── Course group card ──────────────────────────────────────────────────────

function CourseGroup({
  code, name, exams, onEdit, onGrade, onDelete,
}: {
  code: string
  name: string
  exams: ProfessorExam[]
  onEdit: (e: ProfessorExam) => void
  onGrade: (e: ProfessorExam) => void
  onDelete: (e: ProfessorExam) => void
}) {
  const accent = accentFor(code)
  return (
    <section
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)' }}
    >
      {/* Top accent bar */}
      <div
        aria-hidden
        className="h-1"
        style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }}
      />

      {/* Course header */}
      <div className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
        <span className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: accent.color }}>
          {code}
        </span>
        <span className="font-serif text-sm" style={{ color: C.navyDark }}>{name}</span>
        <span className="ml-auto text-[11px]" style={{ color: C.textMuted }}>
          {exams.length} {exams.length === 1 ? 'exam' : 'exams'}
        </span>
      </div>

      {/* Exam rows */}
      <ul>
        {exams.map((e, i) => (
          <ExamRow
            key={e.id}
            exam={e}
            isLast={i === exams.length - 1}
            onEdit={() => onEdit(e)}
            onGrade={() => onGrade(e)}
            onDelete={() => onDelete(e)}
          />
        ))}
      </ul>
    </section>
  )
}

// ── Exam row ────────────────────────────────────────────────────────────────

function ExamRow({
  exam, isLast, onEdit, onGrade, onDelete,
}: {
  exam: ProfessorExam
  isLast: boolean
  onEdit: () => void
  onGrade: () => void
  onDelete: () => void
}) {
  const theme = EXAM_TYPE_THEME[exam.exam_type]
  const gradable = exam.grade_component != null
  const gradedPct = gradable && exam.enrolled_count
    ? Math.round(((exam.graded_count ?? 0) / exam.enrolled_count) * 100)
    : null

  return (
    <li
      className="px-5 py-4 transition-colors hover:bg-black/[0.015]"
      style={{ borderBottom: isLast ? 'none' : `1px solid ${C.borderSoft}` }}
    >
      <div className="flex items-start gap-4 flex-wrap">
        {/* Type pill */}
        <span
          className="text-[10px] tracking-[0.22em] uppercase font-semibold px-2.5 py-1.5 rounded-full text-white inline-flex items-center gap-1.5 flex-shrink-0 mt-0.5"
          style={{ background: `linear-gradient(135deg, ${theme.gradFrom}, ${theme.gradTo})` }}
        >
          <ClipboardList className="size-3" />
          {EXAM_TYPE_LABEL[exam.exam_type]}
        </span>

        {/* Body */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm" style={{ color: C.textBody }}>
            <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: C.navyDark }}>
              <CalendarDays className="size-3.5" style={{ color: theme.color }} />
              {fmtDate(exam.exam_date)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[13px]">
              <Clock className="size-3.5" style={{ color: theme.color }} />
              {fmtTime(exam.start_time)}–{fmtTime(exam.end_time)}
            </span>
            {exam.location && (
              <span
                className="inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-md"
                style={{ backgroundColor: theme.tint, color: theme.color }}
              >
                <MapPin className="size-3" />
                {exam.location}
              </span>
            )}
          </div>

          {/* Grading summary + progress bar */}
          {gradable && exam.enrolled_count != null && (
            <div className="mt-3 max-w-md">
              <div className="flex items-center justify-between text-[11px] mb-1" style={{ color: C.textMuted }}>
                <span>
                  <span className="font-semibold" style={{ color: C.navyDark }}>{exam.graded_count ?? 0}</span>
                  {' / '}{exam.enrolled_count} graded
                  {exam.average_score != null && exam.max_score != null && (
                    <>
                      <span className="mx-1.5">·</span>
                      avg <span className="font-semibold" style={{ color: C.navyDark }}>{exam.average_score.toFixed(2)}</span>
                      {' / '}{exam.max_score}
                    </>
                  )}
                </span>
                {gradedPct != null && (
                  <span className="font-semibold" style={{ color: theme.color }}>{gradedPct}%</span>
                )}
              </div>
              <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: theme.tint }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${gradedPct ?? 0}%`,
                    background: `linear-gradient(90deg, ${theme.gradFrom}, ${theme.gradTo})`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {gradable && (
            <button
              type="button"
              onClick={onGrade}
              className="h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-white transition-all hover:shadow-md"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
            >
              <ClipboardList className="size-3.5" /> Enter grades
              <ArrowUpRight className="size-3.5 opacity-70" />
            </button>
          )}
          <button
            type="button"
            onClick={onEdit}
            title="Edit exam"
            className="size-9 rounded-lg inline-flex items-center justify-center transition-colors hover:bg-black/[0.04]"
            style={{ color: C.navySoft, border: `1px solid ${C.borderSoft}` }}
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete exam"
            className="size-9 rounded-lg inline-flex items-center justify-center transition-colors hover:bg-red-50"
            style={{ color: C.danger, border: `1px solid ${C.borderSoft}` }}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </li>
  )
}

// ── Create / edit dialog ────────────────────────────────────────────────────

function ExamFormDialog({ exam, onClose }: { exam: ProfessorExam | null; onClose: () => void }) {
  const isEdit = exam != null
  const { data: courses = [] } = useProfessorCourses()
  const createMut = useCreateExam()
  const updateMut = useUpdateExam()

  const [courseId, setCourseId] = useState<number | ''>(exam?.course_id ?? '')
  const [examType, setExamType] = useState<ExamType>(exam?.exam_type ?? 'midterm')
  const [examDate, setExamDate] = useState(exam?.exam_date ?? '')
  const [startTime, setStartTime] = useState(exam ? fmtTime(exam.start_time) : '09:00')
  const [endTime, setEndTime] = useState(exam ? fmtTime(exam.end_time) : '11:00')
  const [location, setLocation] = useState(exam?.location ?? '')
  const [error, setError] = useState<string | null>(null)

  const pending = createMut.isPending || updateMut.isPending

  const handleSubmit = async () => {
    setError(null)
    if (!isEdit && courseId === '') { setError('Select a course.'); return }
    if (!examDate) { setError('Pick an exam date.'); return }
    if (!startTime || !endTime) { setError('Set start and end times.'); return }
    if (endTime <= startTime) { setError('End time must be after start time.'); return }

    try {
      if (isEdit && exam) {
        await updateMut.mutateAsync({
          examId: exam.id,
          payload: { exam_type: examType, exam_date: examDate, start_time: startTime, end_time: endTime, location: location.trim() || null },
        })
      } else {
        const payload: ProfessorExamCreatePayload = {
          course_id: courseId as number,
          exam_type: examType,
          exam_date: examDate,
          start_time: startTime,
          end_time: endTime,
          location: location.trim() || null,
        }
        await createMut.mutateAsync(payload)
      }
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err))
    }
  }

  return (
    <Modal onClose={onClose} title={isEdit ? 'Edit Exam' : 'Schedule Exam'}
      subtitle={isEdit && exam ? `${exam.course_code} — ${exam.course_name}` : 'Pick a course and set the details'}>
      <div className="px-5 py-4 space-y-3">
        {!isEdit && (
          <Field label="Course">
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full h-10 rounded-lg border px-3 text-sm bg-white"
              style={{ borderColor: C.border }}
            >
              <option value="">Select a course…</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Exam type">
          <select
            value={examType}
            onChange={(e) => setExamType(e.target.value as ExamType)}
            className="w-full h-10 rounded-lg border px-3 text-sm bg-white"
            style={{ borderColor: C.border }}
          >
            {(Object.keys(EXAM_TYPE_LABEL) as ExamType[]).map((t) => (
              <option key={t} value={t}>{EXAM_TYPE_LABEL[t]}{t === 'midterm' ? ' Exam' : t === 'final' ? ' Exam' : ''}</option>
            ))}
          </select>
          <p className="text-[11px] mt-1.5" style={{ color: C.textMuted }}>{EXAM_TYPE_HINT[examType]}</p>
        </Field>

        <Field label="Date">
          <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)}
            className="w-full h-10 rounded-lg border px-3 text-sm" style={{ borderColor: C.border }} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Start time">
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)}
              className="w-full h-10 rounded-lg border px-3 text-sm" style={{ borderColor: C.border }} />
          </Field>
          <Field label="End time">
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)}
              className="w-full h-10 rounded-lg border px-3 text-sm" style={{ borderColor: C.border }} />
          </Field>
        </div>

        <Field label="Location (optional)">
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Hall B-204"
            className="w-full h-10 rounded-lg border px-3 text-sm" style={{ borderColor: C.border }} />
        </Field>

        {error && (
          <div className="flex items-start gap-2 text-sm p-2.5 rounded-lg" style={{ backgroundColor: C.dangerSoft, color: C.danger, border: `1px solid rgba(192,57,43,0.2)` }}>
            <CircleAlert className="size-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
          </div>
        )}
      </div>

      <DialogFooter onClose={onClose} pending={pending} onSubmit={() => void handleSubmit()}
        submitLabel={isEdit ? 'Save changes' : 'Schedule'} />
    </Modal>
  )
}

// ── Grade entry dialog ──────────────────────────────────────────────────────

function ExamGradesDialog({ exam, onClose }: { exam: ProfessorExam; onClose: () => void }) {
  const { data: sheet, isLoading } = useExamGradeSheet(exam.id)
  const saveMut = useSaveExamGrades()
  const [scores, setScores] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const max = sheet?.max_score ?? exam.max_score ?? 100
  const theme = EXAM_TYPE_THEME[exam.exam_type]

  useEffect(() => {
    if (!sheet) return
    const seed: Record<number, string> = {}
    for (const s of sheet.students) seed[s.enrollment_id] = s.score != null ? String(s.score) : ''
    setScores(seed)
  }, [sheet])

  const handleSave = async () => {
    setError(null)
    const entries: ExamGradeEntry[] = []
    for (const [id, raw] of Object.entries(scores)) {
      const v = raw.trim()
      if (v === '') { entries.push({ enrollment_id: Number(id), score: null }); continue }
      const num = Number(v)
      if (Number.isNaN(num) || num < 0 || num > max) {
        setError(`Each score must be a number between 0 and ${max}.`)
        return
      }
      entries.push({ enrollment_id: Number(id), score: num })
    }
    try {
      await saveMut.mutateAsync({ examId: exam.id, grades: entries })
      setSaved(true)
      setTimeout(onClose, 900)
    } catch (err) {
      setError(apiErrorMessage(err))
    }
  }

  return (
    <Modal onClose={onClose} title={`Enter ${EXAM_TYPE_LABEL[exam.exam_type]} Grades`}
      subtitle={`${exam.course_code} — ${exam.course_name} · out of ${max}`} wide accent={theme}>
      <div className="px-5 py-4">
        {isLoading || !sheet ? (
          <p className="text-sm py-6 text-center" style={{ color: C.textMuted }}>Loading roster…</p>
        ) : sheet.students.length === 0 ? (
          <p className="text-sm py-6 text-center" style={{ color: C.textMuted }}>No students enrolled.</p>
        ) : (
          <div className="max-h-[50vh] overflow-y-auto -mx-1 px-1">
            <div className="space-y-1">
              {sheet.students.map((s) => (
                <div key={s.enrollment_id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-black/[0.02]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: C.navyDark }}>{s.first_name} {s.last_name}</p>
                    <p className="text-[11px] font-mono mt-0.5" style={{ color: C.textMuted }}>{s.student_number}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={max}
                      step="0.25"
                      value={scores[s.enrollment_id] ?? ''}
                      onChange={(e) => setScores((prev) => ({ ...prev, [s.enrollment_id]: clampScore(e.target.value, max) }))}
                      placeholder="—"
                      className="w-20 h-9 rounded-lg border px-2 text-sm text-right font-semibold"
                      style={{ borderColor: C.border, color: C.navyDark }}
                    />
                    <span className="text-xs w-10" style={{ color: C.textMuted }}>/ {max}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 text-sm p-2.5 rounded-lg" style={{ backgroundColor: C.dangerSoft, color: C.danger, border: `1px solid rgba(192,57,43,0.2)` }}>
            <CircleAlert className="size-4 mt-0.5 flex-shrink-0" /><span>{error}</span>
          </div>
        )}
        {saved && (
          <div className="mt-3 text-sm p-2.5 rounded-lg flex items-center gap-2" style={{ backgroundColor: 'rgba(58,122,79,0.1)', color: C.success, border: '1px solid rgba(58,122,79,0.2)' }}>
            ✓ Grades saved.
          </div>
        )}
      </div>

      <DialogFooter onClose={onClose} pending={saveMut.isPending} onSubmit={() => void handleSave()} submitLabel="Save grades" />
    </Modal>
  )
}

// ── Delete confirm ──────────────────────────────────────────────────────────

function ConfirmDeleteDialog({
  exam, pending, onCancel, onConfirm,
}: {
  exam: ProfessorExam; pending: boolean; onCancel: () => void; onConfirm: () => void | Promise<void>
}) {
  return (
    <Modal onClose={onCancel} title="Delete exam?" subtitle={`${exam.course_code} · ${EXAM_TYPE_LABEL[exam.exam_type]} Exam`}>
      <div className="px-5 py-4">
        <p className="text-sm" style={{ color: C.textBody }}>
          This removes the exam from the schedule. Any grades already entered for it stay on the students' records.
        </p>
      </div>
      <div className="flex justify-end gap-2 px-5 py-3" style={{ borderTop: `1px solid ${C.borderSoft}`, backgroundColor: C.bgCardSoft }}>
        <button type="button" onClick={onCancel} className="h-9 px-4 rounded-lg border bg-white text-sm hover:bg-black/[0.03]" style={{ borderColor: C.border, color: C.textBody }}>
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void onConfirm()}
          disabled={pending}
          className="h-9 px-4 rounded-lg text-sm text-white font-semibold inline-flex items-center gap-2"
          style={{ backgroundColor: C.danger }}
        >
          {pending && <Loader2 className="size-3.5 animate-spin" />} Delete
        </button>
      </div>
    </Modal>
  )
}

// ── Shared dialog primitives ────────────────────────────────────────────────

function Modal({
  title, subtitle, children, onClose, wide, accent,
}: {
  title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; wide?: boolean; accent?: Accent
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div
        className={`bg-white rounded-2xl w-full shadow-2xl overflow-hidden ${wide ? 'max-w-xl' : 'max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {accent && (
          <div className="h-1" style={{ background: `linear-gradient(90deg, ${accent.gradFrom}, ${accent.gradTo})` }} />
        )}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
          <div className="min-w-0">
            <h3 className="font-serif text-lg" style={{ color: C.navyDark }}>{title}</h3>
            {subtitle && <p className="text-xs mt-0.5 truncate" style={{ color: C.textMuted }}>{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-black/[0.04]"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[10px] tracking-[0.22em] uppercase font-semibold block mb-1.5" style={{ color: C.gold }}>{label}</label>
      {children}
    </div>
  )
}

function DialogFooter({
  onClose, onSubmit, pending, submitLabel,
}: {
  onClose: () => void; onSubmit: () => void; pending: boolean; submitLabel: string
}) {
  return (
    <div className="flex justify-end gap-2 px-5 py-3" style={{ borderTop: `1px solid ${C.borderSoft}`, backgroundColor: C.bgCardSoft }}>
      <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg border bg-white text-sm hover:bg-black/[0.03]" style={{ borderColor: C.border, color: C.textBody }}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={pending}
        className="h-9 px-4 rounded-lg text-sm text-white font-semibold inline-flex items-center gap-2 transition-all hover:shadow-md disabled:opacity-60"
        style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />} {submitLabel}
      </button>
    </div>
  )
}
