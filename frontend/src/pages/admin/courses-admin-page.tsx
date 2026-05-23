import { useState } from 'react'
import {
  useAdminCourses, useDepartments, useCreateCourse, useUpdateCourse, useDeleteCourse,
} from '@/hooks/queries/use-admin-queries'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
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
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import type { AdminCourse, CoursePayload } from '@/types'

const SEASONS = ['Fall', 'Spring', 'Summer', 'Winter'] as const

const emptyForm: CoursePayload = {
  code: '',
  name: '',
  description: '',
  credits: 3,
  department_id: 1,
  offered_seasons: ['Fall'],
}

export default function CoursesAdminPage() {
  const { data: courses = [], isLoading } = useAdminCourses()
  const { data: departments = [] } = useDepartments()
  const createMut = useCreateCourse()
  const updateMut = useUpdateCourse()
  const deleteMut = useDeleteCourse()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<AdminCourse | null>(null)
  const [form, setForm] = useState<CoursePayload>(emptyForm)

  const filtered = courses.filter(
    (c) =>
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.name.toLowerCase().includes(search.toLowerCase()),
  )

  const openCreate = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true) }
  const openEdit = (c: AdminCourse) => {
    setEditing(c)
    setForm({
      code: c.code,
      name: c.name,
      description: c.description ?? '',
      credits: c.credits,
      department_id: c.department_id,
      offered_seasons: c.offered_seasons ?? [],
    })
    setDialogOpen(true)
  }

  const toggleSeason = (season: string) => {
    const current = form.offered_seasons ?? []
    setForm({
      ...form,
      offered_seasons: current.includes(season)
        ? current.filter((s) => s !== season)
        : [...current, season],
    })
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
            <h1 className="text-2xl font-bold text-foreground">Courses</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage university courses</p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Course
          </Button>
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input placeholder="Search courses..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Semester</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono font-semibold text-primary">{c.code}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell>{c.credits}</TableCell>
                    <TableCell>{c.department_name}</TableCell>
                    <TableCell>{c.offered_seasons.join(', ') || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={c.is_active ? 'default' : 'secondary'}>{c.is_active ? 'Active' : 'Inactive'}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-xs" onClick={() => openEdit(c)}><Pencil className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon-xs" onClick={() => setDeleteId(c.id)}><Trash2 className="size-3.5 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? 'Edit Course' : 'Add Course'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Code</label>
                  <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CCE101" />
                </div>
                <div>
                  <label className="text-sm font-medium">Credits</label>
                  <Input type="number" value={form.credits} onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Name</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Course name" />
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Textarea value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Department</label>
                  <select
                    value={form.department_id}
                    onChange={(e) => setForm({ ...form, department_id: Number(e.target.value) })}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Offered in</label>
                  <div className="flex flex-wrap gap-3 mt-1.5">
                    {SEASONS.map((season) => (
                      <label key={season} className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          checked={(form.offered_seasons ?? []).includes(season)}
                          onChange={() => toggleSeason(season)}
                        />
                        {season}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending}>
                {editing ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Course</AlertDialogTitle>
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
