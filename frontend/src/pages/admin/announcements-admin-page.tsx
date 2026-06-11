import { useEffect, useState } from 'react'
import {
  useAdminAnnouncements, useCreateAnnouncement, useUpdateAnnouncement, useDeleteAnnouncement,
  useDepartments, useFaculties, useAdminCourses,
} from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, Megaphone, Calendar, Clock, Users, AlertTriangle, Info, Bell } from 'lucide-react'
import type { Announcement, AnnouncementPayload, AnnouncementRole } from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const TEXT_BODY = 'var(--iul-text-body)'
const GREEN = '#3f7355'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const PRIORITY: Record<string, { accent: string; icon: typeof Bell }> = {
  high: { accent: RED, icon: AlertTriangle },
  normal: { accent: GOLD, icon: Bell },
  low: { accent: GREEN, icon: Info },
}
const priorityOf = (p: string) => PRIORITY[p] ?? PRIORITY.normal!

const ROLE_OPTIONS: { value: AnnouncementRole; label: string }[] = [
  { value: 'student', label: 'Students' },
  { value: 'professor', label: 'Professors' },
  { value: 'department_head', label: 'Department Heads' },
  { value: 'dean', label: 'Deans' },
]

const YEAR_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

const emptyForm: AnnouncementPayload = {
  title: '',
  content: '',
  priority: 'normal',
  expires_at: null,
  target_roles: [],
  faculty_id: null,
  department_id: null,
  course_id: null,
  target_year: null,
}

function describeAudience(
  a: Announcement,
  ctx: {
    departments: { id: number; name: string }[]
    faculties: { id: number; name: string }[]
    courses: { id: number; code: string; name: string }[]
  },
): string {
  const parts: string[] = []
  if (a.target_roles.length > 0) {
    parts.push(a.target_roles.map((r) => ROLE_OPTIONS.find((o) => o.value === r)?.label ?? r).join(', '))
  }
  if (a.faculty_id) {
    parts.push(ctx.faculties.find((f) => f.id === a.faculty_id)?.name ?? `Faculty #${a.faculty_id}`)
  }
  if (a.department_id) {
    parts.push(ctx.departments.find((d) => d.id === a.department_id)?.name ?? `Dept #${a.department_id}`)
  }
  if (a.course_id) {
    const c = ctx.courses.find((x) => x.id === a.course_id)
    parts.push(c ? `${c.code} – ${c.name}` : `Course #${a.course_id}`)
  }
  if (a.target_year != null) {
    parts.push(`Year ${a.target_year}`)
  }
  return parts.length === 0 ? 'Everyone (university-wide)' : parts.join(' · ')
}

export default function AnnouncementsAdminPage() {
  const { data: announcements = [], isLoading } = useAdminAnnouncements()
  const { data: departments = [] } = useDepartments()
  const { data: faculties = [] } = useFaculties()
  const { data: courses = [] } = useAdminCourses()
  const createMut = useCreateAnnouncement()
  const updateMut = useUpdateAnnouncement()
  const deleteMut = useDeleteAnnouncement()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [form, setForm] = useState<AnnouncementPayload>(emptyForm)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Auto-dismiss the success banner after a few seconds.
  useEffect(() => {
    if (!successMessage) return
    const t = setTimeout(() => setSuccessMessage(null), 3500)
    return () => clearTimeout(t)
  }, [successMessage])

  const openCreate = () => { setEditing(null); setForm(emptyForm); setSubmitError(null); setDialogOpen(true) }
  const openEdit = (a: Announcement) => {
    setEditing(a)
    setForm({
      title: a.title,
      content: a.content,
      priority: a.priority,
      expires_at: a.expires_at,
      is_active: a.is_active,
      target_roles: a.target_roles ?? [],
      faculty_id: a.faculty_id,
      department_id: a.department_id,
      course_id: a.course_id,
      target_year: a.target_year,
    })
    setSubmitError(null)
    setDialogOpen(true)
  }

  const toggleRole = (role: AnnouncementRole) => {
    setForm((f) => ({
      ...f,
      target_roles: f.target_roles.includes(role)
        ? f.target_roles.filter((r) => r !== role)
        : [...f.target_roles, role],
    }))
  }

  // No roles selected = "everyone" (all roles match).
  const noRolesSelected = form.target_roles.length === 0
  const targetsStudents = noRolesSelected || form.target_roles.includes('student')
  const targetsProfessors = noRolesSelected || form.target_roles.includes('professor')
  const showCourse = targetsStudents || targetsProfessors
  const showYear = targetsStudents

  // Cascade-filter departments and courses by the selected faculty.
  // When no faculty is picked, show everything.
  const availableDepartments = form.faculty_id == null
    ? departments
    : departments.filter((d) => d.faculty_id === form.faculty_id)

  const facultyDeptIds = new Set(availableDepartments.map((d) => d.id))
  const availableCourses = (
    form.department_id != null
      ? courses.filter((c) => c.department_id === form.department_id)
      : form.faculty_id != null
        ? courses.filter((c) => facultyDeptIds.has(c.department_id))
        : courses
  )

  // Clear values that no longer apply: hidden fields and cross-faculty leftovers.
  useEffect(() => {
    setForm((f) => {
      const next = { ...f }
      let changed = false
      if (!showCourse && f.course_id !== null) {
        next.course_id = null
        changed = true
      }
      if (!showYear && f.target_year !== null) {
        next.target_year = null
        changed = true
      }
      if (f.faculty_id != null) {
        // Drop department/course that don't belong to the chosen faculty.
        const validDeptIds = new Set(
          departments.filter((d) => d.faculty_id === f.faculty_id).map((d) => d.id),
        )
        if (f.department_id != null && !validDeptIds.has(f.department_id)) {
          next.department_id = null
          changed = true
        }
        if (f.course_id != null) {
          const course = courses.find((c) => c.id === f.course_id)
          if (!course || !validDeptIds.has(course.department_id)) {
            next.course_id = null
            changed = true
          }
        }
      }
      // Also enforce: course must belong to the chosen department.
      if (f.department_id != null && f.course_id != null) {
        const course = courses.find((c) => c.id === f.course_id)
        if (!course || course.department_id !== f.department_id) {
          next.course_id = null
          changed = true
        }
      }
      return changed ? next : f
    })
  }, [showCourse, showYear, form.faculty_id, form.department_id, departments, courses])

  const handleSubmit = async () => {
    setSubmitError(null)
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload: form })
        setSuccessMessage('Announcement updated successfully.')
      } else {
        await createMut.mutateAsync(form)
        setSuccessMessage('Announcement created successfully.')
      }
      setDialogOpen(false)
    } catch (err: unknown) {
      // Surface backend error so silent failures don't hide bugs.
      const e = err as { response?: { data?: { detail?: unknown } }; message?: string }
      const detail = e?.response?.data?.detail
      const msg = typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail.map((d: { msg?: string }) => d?.msg ?? JSON.stringify(d)).join('; ')
          : e?.message ?? 'Request failed'
      setSubmitError(msg)
    }
  }

  const handleToggleActive = async (a: Announcement) => {
    await updateMut.mutateAsync({
      id: a.id,
      payload: {
        title: a.title,
        content: a.content,
        priority: a.priority,
        expires_at: a.expires_at,
        is_active: !a.is_active,
        target_roles: a.target_roles,
        faculty_id: a.faculty_id,
        department_id: a.department_id,
        course_id: a.course_id,
        target_year: a.target_year,
      },
    })
  }

  const handleDelete = async () => {
    if (deleteId) {
      await deleteMut.mutateAsync(deleteId)
      setSuccessMessage('Announcement deleted.')
    }
    setDeleteId(null)
  }

  const audienceCtx = { departments, faculties, courses }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Communications
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Announcements</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage campus announcements</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Announcement
          </button>
        </div>

        {successMessage && (
          <div className="rounded-xl text-sm px-3.5 py-2.5 mb-4 flex items-center gap-2" style={{ backgroundColor: tint(GREEN, 10), border: `1px solid ${tint(GREEN, 40)}`, color: GREEN }}>
            <Info className="size-4" /> {successMessage}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
        ) : announcements.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <Megaphone className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No announcements yet</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Create one with the button above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => {
              const pr = priorityOf(a.priority)
              const PrIcon = pr.icon
              return (
                <div
                  key={a.id}
                  className="relative rounded-2xl p-4 pl-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)', opacity: a.is_active ? 1 : 0.7 }}
                >
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${pr.accent}, ${tint(pr.accent, 60)})` }} />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="size-9 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: tint(pr.accent, 16), color: pr.accent }}>
                        <PrIcon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-serif text-base" style={{ color: NAVY_DARK }}>{a.title}</h3>
                          <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full capitalize" style={{ color: pr.accent, backgroundColor: tint(pr.accent, 16) }}>{a.priority}</span>
                        </div>
                        <p className="text-sm mt-1 line-clamp-2" style={{ color: TEXT_BODY }}>{a.content}</p>
                        <div className="flex items-center gap-x-4 gap-y-1 mt-2.5 text-xs flex-wrap" style={{ color: TEXT_MUTED }}>
                          <span className="inline-flex items-center gap-1.5"><Calendar className="size-3" />{new Date(a.created_at).toLocaleDateString()}</span>
                          {a.expires_at && <span className="inline-flex items-center gap-1.5"><Clock className="size-3" />Expires {new Date(a.expires_at).toLocaleDateString()}</span>}
                          <span className="inline-flex items-center gap-1.5"><Users className="size-3" />{describeAudience(a, audienceCtx)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Switch checked={a.is_active} onCheckedChange={() => void handleToggleActive(a)} />
                      <button onClick={() => openEdit(a)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}><Pencil className="size-3.5" /></button>
                      <button onClick={() => setDeleteId(a.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}><Trash2 className="size-3.5" /></button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? 'Edit Announcement' : 'New Announcement'}</DialogTitle></DialogHeader>
            {submitError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 text-destructive text-sm px-3 py-2">
                {submitError}
              </div>
            )}
            <div className="space-y-4 py-2">
              <div>
                <label className="text-sm font-medium">Title</label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Content</label>
                <Textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={4} />
              </div>

              <div className="border-t pt-3">
                <p className="text-sm font-semibold mb-2">Audience</p>
                <p className="text-xs text-muted-foreground mb-3">
                  Leave all targeting fields empty to send university-wide.
                </p>

                <div>
                  <label className="text-sm font-medium">Send to roles</label>
                  <div className="flex flex-wrap gap-3 mt-1">
                    {ROLE_OPTIONS.map((opt) => (
                      <label key={opt.value} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.target_roles.includes(opt.value)}
                          onChange={() => toggleRole(opt.value)}
                          className="size-4"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">None ticked = all roles.</p>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="text-sm font-medium">Faculty</label>
                    <select
                      value={form.faculty_id ?? ''}
                      onChange={(e) => setForm({ ...form, faculty_id: e.target.value ? Number(e.target.value) : null })}
                      className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                    >
                      <option value="">All faculties</option>
                      {faculties.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Department</label>
                    <select
                      value={form.department_id ?? ''}
                      onChange={(e) => setForm({ ...form, department_id: e.target.value ? Number(e.target.value) : null })}
                      className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                    >
                      <option value="">All departments</option>
                      {availableDepartments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(showCourse || showYear) && (
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    {showCourse && (
                      <div>
                        <label className="text-sm font-medium">Course</label>
                        <select
                          value={form.course_id ?? ''}
                          onChange={(e) => setForm({ ...form, course_id: e.target.value ? Number(e.target.value) : null })}
                          className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                        >
                          <option value="">Any course</option>
                          {availableCourses.map((c) => (
                            <option key={c.id} value={c.id}>{c.code} – {c.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    {showYear && (
                      <div>
                        <label className="text-sm font-medium">Year of study</label>
                        <select
                          value={form.target_year ?? ''}
                          onChange={(e) => setForm({ ...form, target_year: e.target.value ? Number(e.target.value) : null })}
                          className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                        >
                          <option value="">Any year</option>
                          {YEAR_OPTIONS.map((y) => (
                            <option key={y} value={y}>Year {y}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 border-t pt-3">
                <div>
                  <label className="text-sm font-medium">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as AnnouncementPayload['priority'] })}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="high">High</option>
                    <option value="normal">Normal</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Expires At</label>
                  <Input type="datetime-local" value={form.expires_at ?? ''} onChange={(e) => setForm({ ...form, expires_at: e.target.value || null })} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending} style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>{editing ? 'Update' : 'Create'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Announcement</AlertDialogTitle>
              <AlertDialogDescription>Are you sure? This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => void handleDelete()} className="bg-destructive text-white hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
