import { useEffect, useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import {
  useAdminCourseSections,
  useAdminSemesters,
  useCheckSectionConflicts,
  useCreateCourseSection,
  useDeleteCourseSection,
  useSectionWithSchedules,
  useUpdateSectionWithSchedules,
} from '@/hooks/queries/use-registration-queries'
import { useAdminCourses, useAdminProfessors } from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import { CircleAlert, Loader2, Pencil, Plus, Trash2, Layers, Users, UserCircle, CalendarRange } from 'lucide-react'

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
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`
import type {
  CourseSectionPayload,
  SectionConflict,
  SectionScheduleEntry,
} from '@/types'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function emptySchedule(): SectionScheduleEntry {
  return {
    day_of_week: 'Monday',
    start_time: '09:00',
    end_time: '10:30',
    room: '',
    building: '',
  }
}

interface FormState extends CourseSectionPayload {}

function emptyForm(): FormState {
  return {
    course_id: 0,
    semester_id: 0,
    section_code: 'A',
    instructor_id: null,
    capacity: 40,
  }
}

function apiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join('; ')
    }
  }
  if (err instanceof Error) return err.message
  return 'Something went wrong.'
}

export default function CourseSectionsAdminPage() {
  const { data: semesters = [] } = useAdminSemesters()
  const { data: courses = [] } = useAdminCourses()

  const [semesterFilter, setSemesterFilter] = useState<number | undefined>(undefined)
  const [courseFilter, setCourseFilter] = useState<number | undefined>(undefined)

  const filters = useMemo(
    () => ({
      semester_id: semesterFilter,
      course_id: courseFilter,
    }),
    [semesterFilter, courseFilter],
  )

  const { data: sections = [], isLoading } = useAdminCourseSections(filters)
  const createMut = useCreateCourseSection()
  const deleteMut = useDeleteCourseSection()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [wizardSectionId, setWizardSectionId] = useState<number | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const openCreate = () => {
    setForm({
      course_id: courses[0]?.id ?? 0,
      semester_id: semesters[0]?.id ?? 0,
      section_code: 'A',
      instructor_id: null,
      capacity: 40,
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    setFormError(null)
    try {
      await createMut.mutateAsync(form)
      setDialogOpen(false)
    } catch (err) {
      setFormError(apiErrorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (deleteId == null) return
    try {
      await deleteMut.mutateAsync(deleteId)
      setDeleteId(null)
    } catch (err) {
      setFormError(apiErrorMessage(err))
      setDeleteId(null)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Offerings
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              Course <span className="italic" style={{ color: GOLD }}>Sections</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Per-semester offerings of each course — capacity, instructor, code.</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Section
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-5">
          <div className="flex-1 min-w-[180px]">
            <label className="text-[10px] tracking-[0.16em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>Semester</label>
            <select
              value={semesterFilter ?? ''}
              onChange={(e) => setSemesterFilter(e.target.value ? Number(e.target.value) : undefined)}
              className="w-full h-9 mt-1 rounded-lg px-3 text-sm"
              style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
            >
              <option value="">All semesters</option>
              {semesters.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="text-[10px] tracking-[0.16em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>Course</label>
            <select
              value={courseFilter ?? ''}
              onChange={(e) => setCourseFilter(e.target.value ? Number(e.target.value) : undefined)}
              className="w-full h-9 mt-1 rounded-lg px-3 text-sm"
              style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
            >
              <option value="">All courses</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}
            </select>
          </div>
        </div>

        {formError && (
          <Alert variant="destructive" className="mb-4">
            <CircleAlert className="size-4" />
            <AlertTitle>Action failed</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-36 w-full rounded-2xl" />)}</div>
        ) : sections.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <Layers className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No sections found</p>
            <p className="text-xs mt-1 max-w-sm" style={{ color: TEXT_MUTED }}>Use "Open sections" on a semester, or create one manually.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sections.map((s) => {
              const pct = s.capacity > 0 ? Math.min(100, (s.enrolled_count / s.capacity) * 100) : 0
              const full = s.seats_left === 0
              const fillAcc = full ? RED : pct >= 80 ? GOLD : GREEN
              return (
                <div
                  key={s.id}
                  className="group relative rounded-2xl p-4 pl-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; e.currentTarget.style.borderColor = tint(NAVY_SOFT, 55) }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
                >
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${NAVY}, ${NAVY_SOFT})` }} />
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold" style={{ color: GOLD }}>{s.course_code}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: NAVY_SOFT, backgroundColor: tint(NAVY_SOFT, 14) }}>Sec {s.section_code}</span>
                      </div>
                      <h3 className="font-serif text-base leading-snug mt-0.5 truncate" style={{ color: NAVY_DARK }}>{s.course_name}</h3>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs" style={{ color: TEXT_MUTED }}>
                        <span className="inline-flex items-center gap-1.5"><CalendarRange className="size-3.5" style={{ color: NAVY_SOFT }} />{s.semester_name}</span>
                        <span className="inline-flex items-center gap-1.5"><UserCircle className="size-3.5" style={{ color: NAVY_SOFT }} />{s.instructor_name ?? 'Unassigned'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button onClick={() => setWizardSectionId(s.id)} title="Set up section" className="size-8 rounded-lg inline-flex items-center justify-center" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}><Pencil className="size-3.5" /></button>
                      <button onClick={() => setDeleteId(s.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}><Trash2 className="size-3.5" /></button>
                    </div>
                  </div>

                  {/* Enrollment bar */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: TEXT_MUTED }}>
                        <Users className="size-3.5" style={{ color: NAVY_SOFT }} /> Enrollment
                      </span>
                      <span className="text-[11px] font-bold tabular-nums" style={{ color: fillAcc }}>
                        {s.enrolled_count}/{s.capacity}{full && ' · Full'}
                      </span>
                    </div>
                    <div className="w-full rounded-full h-2 overflow-hidden" style={{ backgroundColor: CARD_SOFT }}>
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${fillAcc}, ${tint(fillAcc, 65)})` }} />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Create dialog (simple form). Edits use the wizard below. */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Section</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Course</label>
                  <select
                    value={form.course_id}
                    onChange={(e) =>
                      setForm({ ...form, course_id: Number(e.target.value) })
                    }
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} – {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Semester</label>
                  <select
                    value={form.semester_id}
                    onChange={(e) =>
                      setForm({ ...form, semester_id: Number(e.target.value) })
                    }
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Section code</label>
                  <Input
                    value={form.section_code}
                    onChange={(e) =>
                      setForm({ ...form, section_code: e.target.value })
                    }
                    placeholder="A"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Capacity</label>
                  <Input
                    type="number"
                    value={form.capacity ?? 40}
                    onChange={(e) =>
                      setForm({ ...form, capacity: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                After creating, click the section's edit icon to set its
                instructor and schedule.
              </p>

              {formError && (
                <Alert variant="destructive">
                  <CircleAlert className="size-4" />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleSubmit()}
                disabled={createMut.isPending}
                style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
              >
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <SectionWizardDialog
          sectionId={wizardSectionId}
          onClose={() => setWizardSectionId(null)}
        />

        <AlertDialog
          open={deleteId !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteId(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Section</AlertDialogTitle>
              <AlertDialogDescription>
                This will fail if any students are enrolled in this section.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void handleDelete()}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}

// ── Section Setup Wizard ────────────────────────────────────────────────────

function SectionWizardDialog({
  sectionId,
  onClose,
}: {
  sectionId: number | null
  onClose: () => void
}) {
  const open = sectionId != null
  const { data, isLoading } = useSectionWithSchedules(sectionId)
  const { data: professors = [] } = useAdminProfessors()
  const updateMut = useUpdateSectionWithSchedules()
  const conflictMut = useCheckSectionConflicts()

  const [instructorId, setInstructorId] = useState<number | null>(null)
  const [capacity, setCapacity] = useState(40)
  const [sectionCode, setSectionCode] = useState('A')
  const [schedules, setSchedules] = useState<SectionScheduleEntry[]>([])
  const [conflicts, setConflicts] = useState<SectionConflict[]>([])
  const [formError, setFormError] = useState<string | null>(null)

  // Reset form when a new section is loaded
  useEffect(() => {
    if (data) {
      setInstructorId(data.section.instructor_id)
      setCapacity(data.section.capacity)
      setSectionCode(data.section.section_code)
      // Normalize times to HH:MM for input[type=time]
      setSchedules(
        data.schedules.map((s) => ({
          ...s,
          start_time: s.start_time.slice(0, 5),
          end_time: s.end_time.slice(0, 5),
          room: s.room ?? '',
          building: s.building ?? '',
        })),
      )
      setConflicts([])
      setFormError(null)
    }
  }, [data])

  // Debounced conflict check whenever the schedules array changes
  useEffect(() => {
    if (!sectionId || schedules.length === 0) {
      setConflicts([])
      return
    }
    const handle = setTimeout(() => {
      conflictMut
        .mutateAsync({ id: sectionId, schedules })
        .then((c) => setConflicts(c))
        .catch(() => setConflicts([]))
    }, 400)
    return () => clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId, JSON.stringify(schedules)])

  const addSchedule = () =>
    setSchedules((prev) => [...prev, emptySchedule()])

  const removeSchedule = (idx: number) =>
    setSchedules((prev) => prev.filter((_, i) => i !== idx))

  const updateSchedule = (idx: number, patch: Partial<SectionScheduleEntry>) =>
    setSchedules((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    )

  const handleSave = async () => {
    if (!sectionId) return
    setFormError(null)
    try {
      await updateMut.mutateAsync({
        id: sectionId,
        payload: {
          instructor_id: instructorId,
          capacity,
          section_code: sectionCode,
          schedules,
        },
      })
      onClose()
    } catch (err) {
      setFormError(apiErrorMessage(err))
    }
  }

  const sec = data?.section

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {sec ? (
              <>
                Setup: <span className="font-mono">{sec.course_code}</span>{' '}
                <span className="text-muted-foreground font-normal text-sm">
                  · {sec.semester_name}
                </span>
              </>
            ) : (
              'Setup Section'
            )}
          </DialogTitle>
        </DialogHeader>

        {isLoading || !sec ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="space-y-5 py-2">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Section code</label>
                <Input
                  value={sectionCode}
                  onChange={(e) => setSectionCode(e.target.value)}
                />
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium">Instructor</label>
                <select
                  value={instructorId ?? ''}
                  onChange={(e) =>
                    setInstructorId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                >
                  <option value="">— none —</option>
                  {professors.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                      {p.title ? ` (${p.title})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Capacity</label>
                <Input
                  type="number"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                />
              </div>
              <div className="col-span-2 text-xs text-muted-foreground pt-7">
                Enrolled: {sec.enrolled_count} / {sec.capacity}
                {capacity < sec.enrolled_count && (
                  <span className="text-destructive">
                    {' '}
                    — cannot drop below enrolled count
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium">Schedule</label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={addSchedule}
                  className="gap-1.5 h-7"
                >
                  <Plus className="size-3.5" /> Add time slot
                </Button>
              </div>
              {schedules.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3 text-center border border-dashed border-border rounded-md">
                  No meeting times set yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {schedules.map((s, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] gap-2 items-end"
                    >
                      <div>
                        <label className="text-[10px] text-muted-foreground">
                          Day
                        </label>
                        <select
                          value={s.day_of_week}
                          onChange={(e) =>
                            updateSchedule(idx, { day_of_week: e.target.value })
                          }
                          className="w-full h-9 border border-input rounded-md px-2 text-sm bg-background"
                        >
                          {DAYS.map((d) => (
                            <option key={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground">
                          Start
                        </label>
                        <Input
                          type="time"
                          value={s.start_time}
                          onChange={(e) =>
                            updateSchedule(idx, { start_time: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground">
                          End
                        </label>
                        <Input
                          type="time"
                          value={s.end_time}
                          onChange={(e) =>
                            updateSchedule(idx, { end_time: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground">
                          Room
                        </label>
                        <Input
                          value={s.room ?? ''}
                          onChange={(e) =>
                            updateSchedule(idx, { room: e.target.value })
                          }
                          placeholder="201"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-muted-foreground">
                          Building
                        </label>
                        <Input
                          value={s.building ?? ''}
                          onChange={(e) =>
                            updateSchedule(idx, { building: e.target.value })
                          }
                          placeholder="Engineering"
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-9"
                        onClick={() => removeSchedule(idx)}
                        aria-label="Remove time slot"
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {conflicts.length > 0 && (
              <Alert variant="destructive">
                <CircleAlert className="size-4" />
                <AlertTitle>
                  Schedule conflicts ({conflicts.length})
                </AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4 space-y-0.5 text-sm">
                    {conflicts.map((c, i) => (
                      <li key={i}>
                        Year {c.shared_year}: overlaps with{' '}
                        <span className="font-mono">{c.other_course_code}</span>{' '}
                        sec {c.other_section_code} on {c.day_of_week}{' '}
                        {c.other_start_time.slice(0, 5)}–
                        {c.other_end_time.slice(0, 5)}
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs mt-1.5 opacity-75">
                    You can save anyway — this is a warning, not a block.
                  </p>
                </AlertDescription>
              </Alert>
            )}

            {formError && (
              <Alert variant="destructive">
                <CircleAlert className="size-4" />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={updateMut.isPending || isLoading}
            className="gap-1.5"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
          >
            {updateMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Save Section
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
