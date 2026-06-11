import { useState } from 'react'
import {
  useAdminSchedules, useAdminCourses, useCreateSchedule, useUpdateSchedule, useDeleteSchedule,
} from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, Calendar, Clock, MapPin } from 'lucide-react'
import type { AdminSchedule, SchedulePayload } from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`
const fmtTime = (t: string) => { const [h, m] = t.split(':'); return `${h}:${m}` }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const emptyForm: SchedulePayload = {
  course_id: 0, semester: 'Spring 2026',
  day_of_week: 'Monday', start_time: '08:00', end_time: '09:30',
  instructor_name: '', room: '', building: 'Engineering Building',
}

export default function SchedulesAdminPage() {
  const { data: schedules = [], isLoading } = useAdminSchedules()
  const { data: courses = [] } = useAdminCourses()
  const createMut = useCreateSchedule()
  const updateMut = useUpdateSchedule()
  const deleteMut = useDeleteSchedule()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<AdminSchedule | null>(null)
  const [form, setForm] = useState<SchedulePayload>(emptyForm)

  const openCreate = () => { setEditing(null); setForm({ ...emptyForm, course_id: courses[0]?.id ?? 0 }); setDialogOpen(true) }
  const openEdit = (s: AdminSchedule) => {
    setEditing(s)
    setForm({
      course_id: s.course_id, semester: s.semester, instructor_name: s.instructor_name ?? '',
      day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time,
      room: s.room ?? '', building: s.building ?? '',
    })
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    if (editing) {
      await updateMut.mutateAsync({ id: editing.id, payload: form })
    } else {
      await createMut.mutateAsync(form)
    }
    setDialogOpen(false)
  }

  const handleDelete = async () => {
    if (deleteId) await deleteMut.mutateAsync(deleteId)
    setDeleteId(null)
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Timetable
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Schedules</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage class schedules</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Schedule
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}</div>
        ) : (
          <div className="rounded-2xl overflow-hidden relative" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
            <span className="absolute top-0 left-0 right-0 h-0.5 z-10" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
                    {['Course', 'Instructor', 'Day', 'Time', 'Room', ''].map((h, i) => (
                      <th key={i} className={`px-4 py-3 text-[11px] tracking-[0.1em] uppercase font-semibold ${i === 5 ? 'text-right' : 'text-left'}`} style={{ color: NAVY_SOFT }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {schedules.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-10" style={{ color: TEXT_MUTED }}>No schedules yet.</td></tr>
                  ) : schedules.map((s, idx) => (
                    <tr
                      key={s.id}
                      style={idx < schedules.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = CARD_SOFT)}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td className="px-4 py-3">
                        <span className="font-mono font-bold" style={{ color: GOLD }}>{s.course_code}</span>
                        <span className="ml-2 text-xs" style={{ color: TEXT_MUTED }}>{s.course_name}</span>
                      </td>
                      <td className="px-4 py-3" style={{ color: NAVY_DARK }}>{s.instructor_name}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ color: NAVY_SOFT, backgroundColor: tint(NAVY_SOFT, 12) }}>
                          <Calendar className="size-3" />{s.day_of_week}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5" style={{ color: TEXT_MUTED }}><Clock className="size-3.5" style={{ color: NAVY_SOFT }} />{fmtTime(s.start_time)} – {fmtTime(s.end_time)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5" style={{ color: TEXT_MUTED }}><MapPin className="size-3.5" style={{ color: NAVY_SOFT }} />{s.room}{s.building ? `, ${s.building}` : ''}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(s)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}><Pencil className="size-3.5" /></button>
                          <button onClick={() => setDeleteId(s.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}><Trash2 className="size-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? 'Edit Schedule' : 'Add Schedule'}</DialogTitle></DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-sm font-medium">Course</label>
                <select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: Number(e.target.value) })} className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background">
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Instructor</label>
                <Input value={form.instructor_name} onChange={(e) => setForm({ ...form, instructor_name: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium">Day</label>
                  <select value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })} className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background">
                    {DAYS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Start</label>
                  <Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">End</label>
                  <Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Room</label>
                  <Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Building</label>
                  <Input value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} />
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
              <AlertDialogTitle>Delete Schedule</AlertDialogTitle>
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
