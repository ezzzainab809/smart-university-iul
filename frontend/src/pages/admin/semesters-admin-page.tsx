import { useState } from 'react'
import { isAxiosError } from 'axios'
import {
  useAdminSemesters,
  useCreateSemester,
  useDeleteSemester,
  useOpenSemester,
  useUpdateSemester,
} from '@/hooks/queries/use-registration-queries'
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
import {
  CheckCircle2,
  CircleAlert,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import type { AdminSemester, SemesterPayload } from '@/types'

const SEASON_OPTIONS = ['Fall', 'Spring', 'Summer', 'Winter'] as const

function emptyForm(): SemesterPayload {
  const now = new Date()
  const year = now.getFullYear() + 1
  return {
    name: `Fall ${year}`,
    type: 'Fall',
    year,
    start_date: `${year - 1}-09-01`,
    end_date: `${year}-01-31`,
    registration_opens_at: new Date(year - 1, 7, 1).toISOString(),
    registration_closes_at: new Date(year - 1, 8, 1).toISOString(),
    add_drop_closes_at: new Date(year - 1, 8, 15).toISOString(),
    is_current: false,
  }
}

// HTML datetime-local input expects YYYY-MM-DDTHH:mm (no Z, no seconds).
function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`
}
function fromLocalInput(v: string): string {
  // Treat the local input as local time and convert to UTC ISO for the API.
  return new Date(v).toISOString()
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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function SemestersAdminPage() {
  const { data: semesters = [], isLoading } = useAdminSemesters()
  const createMut = useCreateSemester()
  const updateMut = useUpdateSemester()
  const deleteMut = useDeleteSemester()
  const openMut = useOpenSemester()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminSemester | null>(null)
  const [form, setForm] = useState<SemesterPayload>(emptyForm())
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [openResult, setOpenResult] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm())
    setFormError(null)
    setDialogOpen(true)
  }

  const openEdit = (s: AdminSemester) => {
    setEditing(s)
    setForm({
      name: s.name,
      type: s.type,
      year: s.year,
      start_date: s.start_date,
      end_date: s.end_date,
      registration_opens_at: s.registration_opens_at,
      registration_closes_at: s.registration_closes_at,
      add_drop_closes_at: s.add_drop_closes_at,
      is_current: s.is_current,
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    setFormError(null)
    try {
      if (editing) {
        await updateMut.mutateAsync({ id: editing.id, payload: form })
      } else {
        await createMut.mutateAsync(form)
      }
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

  const handleOpen = async (s: AdminSemester) => {
    setOpenResult(null)
    try {
      const r = await openMut.mutateAsync(s.id)
      setOpenResult(
        `Opened ${s.name}: ${r.sections_created} section(s) created, ` +
          `${r.courses_skipped} already had a section.`,
      )
    } catch (err) {
      setOpenResult(`Failed: ${apiErrorMessage(err)}`)
    }
  }

  const handleSetCurrent = async (s: AdminSemester) => {
    if (s.is_current) return
    try {
      await updateMut.mutateAsync({ id: s.id, payload: { is_current: true } })
    } catch (err) {
      setOpenResult(`Failed to set current: ${apiErrorMessage(err)}`)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Semesters</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage the registration calendar. Click "Open" to bulk-create sections
              for every course tagged with this semester's season.
            </p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Semester
          </Button>
        </div>

        {openResult && (
          <Alert className="mb-4">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{openResult}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Reg window</TableHead>
                  <TableHead>Current</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {semesters.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-semibold">{s.name}</TableCell>
                    <TableCell>{s.type}</TableCell>
                    <TableCell>{s.year}</TableCell>
                    <TableCell className="text-sm">
                      {formatDate(s.start_date)} – {formatDate(s.end_date)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(s.registration_opens_at)} –{' '}
                      {formatDate(s.registration_closes_at)}
                    </TableCell>
                    <TableCell>
                      {s.is_current ? (
                        <Badge>Current</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleSetCurrent(s)}
                          className="h-7 px-2 text-xs"
                        >
                          Set current
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleOpen(s)}
                          disabled={openMut.isPending}
                          className="h-7 px-2 text-xs gap-1"
                          title="Bulk-create sections for this semester"
                        >
                          <Play className="size-3.5" /> Open
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openEdit(s)}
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
                {semesters.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No semesters yet — click "Add Semester" to create one.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        )}

        {/* Create / Edit dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? 'Edit Semester' : 'Add Semester'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Name</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Fall 2027"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {SEASON_OPTIONS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium">Year</label>
                  <Input
                    type="number"
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Start date</label>
                  <Input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">End date</label>
                  <Input
                    type="date"
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium">Reg opens</label>
                  <Input
                    type="datetime-local"
                    value={toLocalInput(form.registration_opens_at)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        registration_opens_at: fromLocalInput(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Reg closes</label>
                  <Input
                    type="datetime-local"
                    value={toLocalInput(form.registration_closes_at)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        registration_closes_at: fromLocalInput(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Add/drop closes</label>
                  <Input
                    type="datetime-local"
                    value={toLocalInput(form.add_drop_closes_at)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        add_drop_closes_at: fromLocalInput(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="is_current"
                  type="checkbox"
                  checked={form.is_current ?? false}
                  onChange={(e) => setForm({ ...form, is_current: e.target.checked })}
                />
                <label htmlFor="is_current" className="text-sm">
                  Mark as current semester (clears the flag on others)
                </label>
              </div>

              {formError && (
                <Alert variant="destructive">
                  <CircleAlert className="size-4" />
                  <AlertTitle>Save failed</AlertTitle>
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
                disabled={createMut.isPending || updateMut.isPending}
              >
                {editing ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={deleteId !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteId(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Semester</AlertDialogTitle>
              <AlertDialogDescription>
                This will fail if any sections still belong to this semester.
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
