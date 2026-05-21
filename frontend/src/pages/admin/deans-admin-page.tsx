import { useState, useEffect } from 'react'
import {
  useAdminDeans, useFaculties, useCreateDean, useUpdateDean, useDeleteDean,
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
import { Plus, Pencil, Trash2, Search, CheckCircle2 } from 'lucide-react'
import type {
  AdminDean, DeanCreatePayload, DeanUpdatePayload,
} from '@/types'

const TITLES = ['Dean', 'Associate Dean', 'Acting Dean'] as const
type DeanTitle = (typeof TITLES)[number]

const UNIVERSITY_EMAIL_DOMAIN = '@iul.edu.lb'
const NAME_REGEX = /^[A-Za-z؀-ۿ\s'-]+$/
const DEAN_EMPLOYEE_ID_REGEX = /^DEAN\d{3,4}$/
const LEBANESE_PHONE_REGEX = /^(\+961|961|0)\d{7,8}$/
const DEAN_CONTACT_EMAIL_REGEX = /^dean\.[a-z][a-z\-_]*@iul\.edu\.lb$/

const today = () => new Date().toISOString().slice(0, 10)

const emptyCreate: DeanCreatePayload = {
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  employee_id: null,
  faculty_id: 0,
  title: 'Dean',
  appointment_date: today(),
  term_start: today(),
  term_end: null,
  office_location: null,
  office_hours: null,
  phone_number: null,
  contact_email: null,
  bio: null,
  rfid_tag: null,
}

type FormErrors = Partial<Record<keyof DeanCreatePayload, string>>

function validateForm(form: DeanCreatePayload, isEdit: boolean): FormErrors {
  const errs: FormErrors = {}

  if (!isEdit) {
    if (!form.email) errs.email = 'Email is required'
    else if (!form.email.toLowerCase().endsWith(UNIVERSITY_EMAIL_DOMAIN))
      errs.email = `Email must use the ${UNIVERSITY_EMAIL_DOMAIN} domain`

    if (!form.password) errs.password = 'Password is required'
    else if (form.password.length < 8) errs.password = 'Password must be at least 8 characters'
    else if (!/[A-Za-z]/.test(form.password)) errs.password = 'Password must contain at least one letter'
    else if (!/\d/.test(form.password)) errs.password = 'Password must contain at least one number'
  }

  if (!form.first_name) errs.first_name = 'First name is required'
  else if (!NAME_REGEX.test(form.first_name))
    errs.first_name = 'Only letters, spaces, hyphens, apostrophes allowed'

  if (!form.last_name) errs.last_name = 'Last name is required'
  else if (!NAME_REGEX.test(form.last_name))
    errs.last_name = 'Only letters, spaces, hyphens, apostrophes allowed'

  if (form.employee_id && !DEAN_EMPLOYEE_ID_REGEX.test(form.employee_id))
    errs.employee_id = 'Must be DEAN followed by 3 or 4 digits (e.g., DEAN001)'

  if (!form.faculty_id) errs.faculty_id = 'Faculty is required'
  if (!form.title || !TITLES.includes(form.title as DeanTitle))
    errs.title = `Title must be one of: ${TITLES.join(', ')}`

  if (!form.appointment_date) errs.appointment_date = 'Appointment date is required'
  if (!form.term_start) errs.term_start = 'Term start is required'

  const yr = (s: string | null | undefined) => (s ? new Date(s).getFullYear() : null)
  const nowYr = new Date().getFullYear()
  const appt = yr(form.appointment_date)
  if (appt !== null && (appt < 1950 || appt > nowYr + 10))
    errs.appointment_date = `Appointment date must be between 1950 and ${nowYr + 10}`

  const tStart = yr(form.term_start)
  if (tStart !== null && (tStart < 1950 || tStart > nowYr + 10))
    errs.term_start = `Term start must be between 1950 and ${nowYr + 10}`

  if (form.term_end) {
    const tEnd = yr(form.term_end)
    if (tEnd !== null && (tEnd < 1950 || tEnd > nowYr + 10))
      errs.term_end = `Term end must be between 1950 and ${nowYr + 10}`
    if (
      form.term_start &&
      form.term_end &&
      new Date(form.term_end) <= new Date(form.term_start)
    ) {
      errs.term_end = 'Term end must be after term start'
    }
  }

  if (form.phone_number) {
    const normalized = form.phone_number.replace(/[\s\-()]/g, '')
    if (!LEBANESE_PHONE_REGEX.test(normalized))
      errs.phone_number = 'Must be a valid Lebanese number (e.g., +961 70 123 456)'
  }

  if (form.contact_email) {
    if (!DEAN_CONTACT_EMAIL_REGEX.test(form.contact_email.toLowerCase()))
      errs.contact_email =
        'Contact email must be role-based (e.g., dean.engineering@iul.edu.lb)'
  }

  return errs
}

export default function DeansAdminPage() {
  const { data: deans = [], isLoading } = useAdminDeans()
  const { data: faculties = [] } = useFaculties()
  const createMut = useCreateDean()
  const updateMut = useUpdateDean()
  const deleteMut = useDeleteDean()

  const [search, setSearch] = useState('')
  const [facultyFilter, setFacultyFilter] = useState<number | 'all'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<AdminDean | null>(null)
  const [form, setForm] = useState<DeanCreatePayload>(emptyCreate)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!successMessage) return
    const timer = setTimeout(() => setSuccessMessage(null), 3000)
    return () => clearTimeout(timer)
  }, [successMessage])

  const updateField = <K extends keyof DeanCreatePayload>(
    key: K, value: DeanCreatePayload[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const filtered = deans.filter((d) => {
    const haystack = `${d.employee_id} ${d.first_name} ${d.last_name}`.toLowerCase()
    const matchesSearch = haystack.includes(search.toLowerCase())
    const matchesFaculty = facultyFilter === 'all' || d.faculty_id === facultyFilter
    return matchesSearch && matchesFaculty
  })

  const isFacultyOccupied = (facultyId: number, title: string, excludeId?: number) => {
    if (title.toLowerCase() !== 'dean') return false
    return deans.some(
      (d) =>
        d.id !== excludeId &&
        d.faculty_id === facultyId &&
        d.title.toLowerCase() === 'dean' &&
        d.term_end === null,
    )
  }

  const openCreate = () => {
    setEditing(null)
    setForm({
      ...emptyCreate,
      faculty_id: faculties[0]?.id ?? 0,
    })
    setError(null)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (d: AdminDean) => {
    setEditing(d)
    setForm({
      email: '',
      password: '',
      first_name: d.first_name,
      last_name: d.last_name,
      employee_id: d.employee_id,
      faculty_id: d.faculty_id,
      title: d.title,
      appointment_date: d.appointment_date,
      term_start: d.term_start,
      term_end: d.term_end,
      office_location: d.office_location,
      office_hours: d.office_hours,
      phone_number: d.phone_number,
      contact_email: d.contact_email,
      bio: d.bio,
      rfid_tag: null,
    })
    setError(null)
    setErrors({})
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    setError(null)
    const validationErrors = validateForm(form, editing !== null)

    if (
      isFacultyOccupied(form.faculty_id, form.title, editing?.id)
      && !form.term_end
    ) {
      validationErrors.faculty_id = (
        'This faculty already has an active Dean. Use Associate/Acting Dean, '
        + 'or set the existing dean\'s term end first.'
      )
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})

    try {
      if (editing) {
        const payload: DeanUpdatePayload = {
          first_name: form.first_name,
          last_name: form.last_name,
          employee_id: form.employee_id,
          faculty_id: form.faculty_id,
          title: form.title,
          appointment_date: form.appointment_date,
          term_start: form.term_start,
          term_end: form.term_end,
          office_location: form.office_location || null,
          office_hours: form.office_hours || null,
          phone_number: form.phone_number || null,
          contact_email: form.contact_email || null,
          bio: form.bio || null,
        }
        await updateMut.mutateAsync({ id: editing.id, payload })
        setSuccessMessage(`Dean ${form.first_name} ${form.last_name} updated successfully.`)
      } else {
        const created = await createMut.mutateAsync(form)
        setSuccessMessage(
          `Dean ${created.first_name} ${created.last_name} created with ID ${created.employee_id}.`,
        )
      }
      setDialogOpen(false)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        ?? 'Something went wrong'
      setError(typeof msg === 'string' ? msg : 'Something went wrong')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const target = deans.find((d) => d.id === deleteId)
    try {
      await deleteMut.mutateAsync(deleteId)
      if (target) {
        setSuccessMessage(
          `Dean ${target.first_name} ${target.last_name} deleted successfully.`,
        )
      }
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        ?? 'Failed to delete dean'
      setError(typeof msg === 'string' ? msg : 'Failed to delete dean')
    }
    setDeleteId(null)
  }

  return (
    <div className="h-full overflow-y-auto relative">
      {successMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-green-600 text-white px-4 py-2.5 rounded-md shadow-lg animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="size-5" />
          <span className="text-sm font-medium">{successMessage}</span>
        </div>
      )}
      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Deans</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage faculty leadership
            </p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Dean
          </Button>
        </div>

        <div className="flex gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or employee ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(
              e.target.value === 'all' ? 'all' : Number(e.target.value),
            )}
            className="h-9 border border-input rounded-md px-3 text-sm bg-background min-w-[200px]"
          >
            <option value="all">All faculties</option>
            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Faculty</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No deans found.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono font-semibold text-primary">
                      {d.employee_id}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{d.first_name} {d.last_name}</span>
                        {!d.is_active && (
                          <Badge variant="outline" className="text-xs">Inactive</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{d.title}</Badge></TableCell>
                    <TableCell>{d.faculty_name ?? '—'}</TableCell>
                    <TableCell className="text-xs">
                      {d.term_start}
                      {d.term_end ? ` → ${d.term_end}` : ' → present'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {d.contact_email ?? d.phone_number ?? '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openEdit(d)}
                          title="Edit"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setDeleteId(d.id)}
                          title="Delete"
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Dean' : 'Add Dean'}</DialogTitle>
          </DialogHeader>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {!editing && (
              <>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Email *
                  </label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="dean.engineering@iul.edu.lb"
                    className={errors.email ? 'border-destructive' : ''}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive mt-1">{errors.email}</p>
                  )}
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground">
                    Password *
                  </label>
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder="Min. 8 chars, 1 letter + 1 number"
                    className={errors.password ? 'border-destructive' : ''}
                  />
                  {errors.password && (
                    <p className="text-xs text-destructive mt-1">{errors.password}</p>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-medium text-muted-foreground">First name *</label>
              <Input
                value={form.first_name}
                onChange={(e) => updateField('first_name', e.target.value)}
                className={errors.first_name ? 'border-destructive' : ''}
              />
              {errors.first_name && (
                <p className="text-xs text-destructive mt-1">{errors.first_name}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Last name *</label>
              <Input
                value={form.last_name}
                onChange={(e) => updateField('last_name', e.target.value)}
                className={errors.last_name ? 'border-destructive' : ''}
              />
              {errors.last_name && (
                <p className="text-xs text-destructive mt-1">{errors.last_name}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Employee ID
              </label>
              <Input
                value={form.employee_id ?? ''}
                onChange={(e) => updateField('employee_id', e.target.value || null)}
                placeholder="Auto-generated if blank"
                className={errors.employee_id ? 'border-destructive' : ''}
              />
              {errors.employee_id && (
                <p className="text-xs text-destructive mt-1">{errors.employee_id}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Title *</label>
              <select
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                className={`flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm ${
                  errors.title ? 'border-destructive' : 'border-input'
                }`}
              >
                {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              {errors.title && (
                <p className="text-xs text-destructive mt-1">{errors.title}</p>
              )}
            </div>

            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Faculty *</label>
              <select
                value={form.faculty_id}
                onChange={(e) => updateField('faculty_id', Number(e.target.value))}
                className={`flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm ${
                  errors.faculty_id ? 'border-destructive' : 'border-input'
                }`}
              >
                <option value={0}>Select faculty…</option>
                {faculties.map((f) => {
                  const occupied = isFacultyOccupied(f.id, form.title, editing?.id)
                  return (
                    <option key={f.id} value={f.id}>
                      {f.name} {occupied ? '(active Dean exists)' : ''}
                    </option>
                  )
                })}
              </select>
              {errors.faculty_id && (
                <p className="text-xs text-destructive mt-1">{errors.faculty_id}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Appointment date *
              </label>
              <Input
                type="date"
                value={form.appointment_date}
                onChange={(e) => updateField('appointment_date', e.target.value)}
                className={errors.appointment_date ? 'border-destructive' : ''}
              />
              {errors.appointment_date && (
                <p className="text-xs text-destructive mt-1">{errors.appointment_date}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Term start *</label>
              <Input
                type="date"
                value={form.term_start}
                onChange={(e) => updateField('term_start', e.target.value)}
                className={errors.term_start ? 'border-destructive' : ''}
              />
              {errors.term_start && (
                <p className="text-xs text-destructive mt-1">{errors.term_start}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Term end (blank = active)
              </label>
              <Input
                type="date"
                value={form.term_end ?? ''}
                onChange={(e) => updateField('term_end', e.target.value || null)}
                className={errors.term_end ? 'border-destructive' : ''}
              />
              {errors.term_end && (
                <p className="text-xs text-destructive mt-1">{errors.term_end}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Office</label>
              <Input
                value={form.office_location ?? ''}
                onChange={(e) => updateField('office_location', e.target.value || null)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Phone</label>
              <Input
                value={form.phone_number ?? ''}
                onChange={(e) => updateField('phone_number', e.target.value || null)}
                placeholder="+961 70 123 456"
                className={errors.phone_number ? 'border-destructive' : ''}
              />
              {errors.phone_number && (
                <p className="text-xs text-destructive mt-1">{errors.phone_number}</p>
              )}
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Contact email (role-based)
              </label>
              <Input
                type="email"
                value={form.contact_email ?? ''}
                onChange={(e) => updateField('contact_email', e.target.value || null)}
                placeholder="dean.engineering@iul.edu.lb"
                className={errors.contact_email ? 'border-destructive' : ''}
              />
              {errors.contact_email && (
                <p className="text-xs text-destructive mt-1">{errors.contact_email}</p>
              )}
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Office hours</label>
              <Textarea
                value={form.office_hours ?? ''}
                onChange={(e) => updateField('office_hours', e.target.value || null)}
                rows={2}
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Bio</label>
              <Textarea
                value={form.bio ?? ''}
                onChange={(e) => updateField('bio', e.target.value || null)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMut.isPending || updateMut.isPending}
            >
              {editing ? 'Save changes' : 'Create dean'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteId !== null}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this dean?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the dean record. If the person has no other faculty
              roles (professor or department head), their account and personal record
              will also be deleted. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
