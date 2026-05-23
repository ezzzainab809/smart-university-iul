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
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import { CircleAlert, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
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
      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Course Sections</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Per-semester offerings of each course (capacity, instructor, code).
            </p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Section
          </Button>
        </div>

        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex-1 min-w-[180px]">
            <label className="text-xs font-medium text-muted-foreground">
              Semester
            </label>
            <select
              value={semesterFilter ?? ''}
              onChange={(e) =>
                setSemesterFilter(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
            >
              <option value="">All semesters</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="text-xs font-medium text-muted-foreground">Course</label>
            <select
              value={courseFilter ?? ''}
              onChange={(e) =>
                setCourseFilter(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} – {c.name}
                </option>
              ))}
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
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Section</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Enrollment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sections.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <span className="font-mono font-semibold text-primary">
                        {s.course_code}
                      </span>
                      <span className="ml-2 text-sm text-muted-foreground">
                        {s.course_name}
                      </span>
                    </TableCell>
                    <TableCell>{s.semester_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{s.section_code}</Badge>
                    </TableCell>
                    <TableCell>{s.instructor_name ?? '—'}</TableCell>
                    <TableCell>
                      <span
                        className={
                          s.seats_left === 0
                            ? 'text-destructive font-medium'
                            : undefined
                        }
                      >
                        {s.enrolled_count}/{s.capacity}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setWizardSectionId(s.id)}
                          title="Set up section (instructor, capacity, schedule)"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setDeleteId(s.id)}
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {sections.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      No sections found. Use "Open" on a semester (or create one manually).
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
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
          >
            {updateMut.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Save Section
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
