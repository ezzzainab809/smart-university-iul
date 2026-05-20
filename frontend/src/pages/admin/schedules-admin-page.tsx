import { useState } from 'react'
import {
  useAdminSchedules, useAdminCourses, useCreateSchedule, useUpdateSchedule, useDeleteSchedule,
} from '@/hooks/queries/use-admin-queries'
import { Card } from '@/components/ui/card'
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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { AdminSchedule, SchedulePayload } from '@/types'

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
      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Schedules</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage class schedules</p>
          </div>
          <Button onClick={openCreate} className="gap-2"><Plus className="size-4" /> Add Schedule</Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Day</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <span className="font-mono font-semibold text-primary">{s.course_code}</span>
                      <span className="text-muted-foreground ml-2 text-xs">{s.course_name}</span>
                    </TableCell>
                    <TableCell>{s.instructor_name}</TableCell>
                    <TableCell>{s.day_of_week}</TableCell>
                    <TableCell>{s.start_time} – {s.end_time}</TableCell>
                    <TableCell>{s.room}, {s.building}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-xs" onClick={() => openEdit(s)}><Pencil className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon-xs" onClick={() => setDeleteId(s.id)}><Trash2 className="size-3.5 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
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
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending}>{editing ? 'Update' : 'Create'}</Button>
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
