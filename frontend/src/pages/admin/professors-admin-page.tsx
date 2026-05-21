import { useState, useEffect } from 'react'
import {
  useAdminProfessors, useDepartments, useCreateProfessor, useUpdateProfessor, useDeleteProfessor,
  usePromoteToDean,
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
import { Plus, Pencil, Trash2, Search, CheckCircle2, Crown } from 'lucide-react'
import type {
  AdminProfessor, ProfessorCreatePayload, ProfessorUpdatePayload, ProfessorTitle,
  PromoteToDeanPayload,
} from '@/types'

const TITLES: ProfessorTitle[] = [
  'Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Adjunct Professor',
]

const emptyCreate: ProfessorCreatePayload = {
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  employee_id: null,
  department_id: 1,
  title: 'Lecturer',
  specialization: null,
  hire_date: null,
  office_location: null,
  office_hours: null,
  phone_number: null,
  contact_email: null,
  bio: null,
  rfid_tag: null,
}

const UNIVERSITY_EMAIL_DOMAIN = '@iul.edu.lb'
const NAME_REGEX = /^[A-Za-z؀-ۿ\s'-]+$/
const EMPLOYEE_ID_REGEX = /^EMP\d{4}$/
const LEBANESE_PHONE_REGEX = /^(\+961|961|0)\d{7,8}$/
const DEAN_CONTACT_EMAIL_REGEX = /^dean\.[a-z][a-z\-_]*@iul\.edu\.lb$/

type FormErrors = Partial<Record<keyof ProfessorCreatePayload, string>>

function validateForm(form: ProfessorCreatePayload, isEdit: boolean): FormErrors {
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

  if (isEdit && form.employee_id && !EMPLOYEE_ID_REGEX.test(form.employee_id))
    errs.employee_id = 'Must be EMP followed by 4 digits (e.g., EMP0108)'

  if (!form.department_id) errs.department_id = 'Department is required'

  if (form.phone_number) {
    const normalized = form.phone_number.replace(/[\s\-()]/g, '')
    if (!LEBANESE_PHONE_REGEX.test(normalized))
      errs.phone_number = 'Must be a valid Lebanese number (e.g., +961 70 123 456)'
  }

  if (form.hire_date) {
    const hire = new Date(form.hire_date)
    const today = new Date()
    if (hire > today) errs.hire_date = 'Hire date cannot be in the future'
    else if (hire.getFullYear() < 1950) errs.hire_date = 'Hire date seems too far in the past'
  }

  return errs
}

export default function ProfessorsAdminPage() {
  const { data: professors = [], isLoading } = useAdminProfessors()
  const { data: departments = [] } = useDepartments()
  const createMut = useCreateProfessor()
  const updateMut = useUpdateProfessor()
  const deleteMut = useDeleteProfessor()
  const promoteMut = usePromoteToDean()

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<number | 'all'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<AdminProfessor | null>(null)
  const [form, setForm] = useState<ProfessorCreatePayload>(emptyCreate)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [promoting, setPromoting] = useState<AdminProfessor | null>(null)
  const [promoteForm, setPromoteForm] = useState<PromoteToDeanPayload>({
    title: 'Dean',
    office_location: null,
    office_hours: null,
    continue_teaching: false,
    phone_number: null,
    contact_email: null,
    bio: null,
  })
  const [promoteError, setPromoteError] = useState<string | null>(null)

  useEffect(() => {
    if (!successMessage) return
    const timer = setTimeout(() => setSuccessMessage(null), 3000)
    return () => clearTimeout(timer)
  }, [successMessage])

  const updateField = <K extends keyof ProfessorCreatePayload>(
    key: K, value: ProfessorCreatePayload[K],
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

  const filtered = professors.filter((p) => {
    const matchesSearch = p.employee_id.toLowerCase().includes(search.toLowerCase())
    const matchesDept = departmentFilter === 'all' || p.department_id === departmentFilter
    return matchesSearch && matchesDept
  })

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyCreate, department_id: departments[0]?.id ?? 1 })
    setError(null)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (p: AdminProfessor) => {
    setEditing(p)
    setForm({
      email: '',
      password: '',
      first_name: p.first_name,
      last_name: p.last_name,
      employee_id: p.employee_id,
      department_id: p.department_id ?? 1,
      title: p.title as ProfessorTitle,
      specialization: p.specialization,
      hire_date: p.hire_date,
      office_location: p.office_location,
      office_hours: p.office_hours,
      phone_number: p.phone_number,
      contact_email: p.contact_email,
      bio: p.bio,
      rfid_tag: null,
    })
    setError(null)
    setErrors({})
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    setError(null)
    const validationErrors = validateForm(form, editing !== null)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})

    try {
      if (editing) {
        const payload: ProfessorUpdatePayload = {
          first_name: form.first_name,
          last_name: form.last_name,
          employee_id: form.employee_id,
          department_id: form.department_id,
          title: form.title,
          specialization: form.specialization || null,
          hire_date: form.hire_date || null,
          office_location: form.office_location || null,
          office_hours: form.office_hours || null,
          phone_number: form.phone_number || null,
          contact_email: form.contact_email || null,
          bio: form.bio || null,
        }
        await updateMut.mutateAsync({ id: editing.id, payload })
        setSuccessMessage(`Professor ${form.first_name} ${form.last_name} updated successfully.`)
      } else {
        const { employee_id, ...rest } = form
        void employee_id
        const created = await createMut.mutateAsync(rest)
        setSuccessMessage(`Professor ${created.first_name} ${created.last_name} created with ID ${created.employee_id}.`)
      }
      setDialogOpen(false)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Something went wrong'
      setError(typeof msg === 'string' ? msg : 'Something went wrong')
    }
  }

  const openPromote = (p: AdminProfessor) => {
    setPromoting(p)
    setPromoteForm({
      title: 'Dean',
      office_location: null,
      office_hours: null,
      continue_teaching: false,
      phone_number: p.phone_number,
      contact_email: null,
      bio: p.bio,
    })
    setPromoteError(null)
  }

  const handlePromote = async () => {
    if (!promoting) return
    setPromoteError(null)
    if (!promoteForm.title.trim()) {
      setPromoteError('Title is required')
      return
    }
    if (
      promoteForm.contact_email &&
      !DEAN_CONTACT_EMAIL_REGEX.test(promoteForm.contact_email.toLowerCase())
    ) {
      setPromoteError('Contact email must be role-based (e.g., dean.engineering@iul.edu.lb)')
      return
    }
    try {
      await promoteMut.mutateAsync({ professorId: promoting.id, payload: promoteForm })
      setSuccessMessage(`${promoting.first_name} ${promoting.last_name} promoted to ${promoteForm.title}.`)
      setPromoting(null)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Promotion failed'
      setPromoteError(typeof msg === 'string' ? msg : 'Promotion failed')
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    const target = professors.find((p) => p.id === deleteId)
    try {
      await deleteMut.mutateAsync(deleteId)
      if (target) setSuccessMessage(`Professor ${target.first_name} ${target.last_name} deleted successfully.`)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to delete professor'
      setError(typeof msg === 'string' ? msg : 'Failed to delete professor')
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
            <h1 className="text-2xl font-bold text-foreground">Professors</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage faculty records</p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Professor
          </Button>
        </div>

        <div className="flex gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by employee ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(
              e.target.value === 'all' ? 'all' : Number(e.target.value),
            )}
            className="h-9 border border-input rounded-md px-3 text-sm bg-background min-w-[200px]"
          >
            <option value="all">All departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Specialization</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No professors found.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-semibold text-primary">{p.employee_id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{p.first_name} {p.last_name}</span>
                        {p.roles?.includes('dean') && (
                          <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100">Dean</Badge>
                        )}
                        {!p.is_teaching && (
                          <Badge variant="outline" className="text-xs">Inactive</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{p.title}</Badge></TableCell>
                    <TableCell>{p.department_name ?? '—'}</TableCell>
                    <TableCell>{p.specialization ?? '—'}</TableCell>
                    <TableCell className="text-xs">{p.phone_number ?? p.contact_email ?? '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {!p.roles?.includes('dean') && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => openPromote(p)}
                            title="Promote to Dean"
                          >
                            <Crown className="size-3.5 text-amber-500" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon-xs" onClick={() => openEdit(p)} title="Edit">
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon-xs" onClick={() => setDeleteId(p.id)} title="Delete">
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

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? 'Edit Professor' : 'Add Professor'}</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {!editing && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Email *</label>
                    <Input type="email" value={form.email} onChange={(e) => updateField('email', e.target.value)} placeholder="prof@iul.edu.lb" />
                    {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="text-sm font-medium">Password *</label>
                    <Input type="password" value={form.password} onChange={(e) => updateField('password', e.target.value)} placeholder="Min 8 chars" />
                    {errors.password && <p className="text-xs text-destructive mt-1">{errors.password}</p>}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">First Name *</label>
                  <Input value={form.first_name} onChange={(e) => updateField('first_name', e.target.value)} />
                  {errors.first_name && <p className="text-xs text-destructive mt-1">{errors.first_name}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Last Name *</label>
                  <Input value={form.last_name} onChange={(e) => updateField('last_name', e.target.value)} />
                  {errors.last_name && <p className="text-xs text-destructive mt-1">{errors.last_name}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {editing && (
                  <div>
                    <label className="text-sm font-medium">Employee ID *</label>
                    <Input value={form.employee_id ?? ''} onChange={(e) => updateField('employee_id', e.target.value)} placeholder="EMP0108" />
                    {errors.employee_id && <p className="text-xs text-destructive mt-1">{errors.employee_id}</p>}
                  </div>
                )}
                <div className={editing ? '' : 'col-span-2'}>
                  <label className="text-sm font-medium">Title *</label>
                  <select
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value as ProfessorTitle)}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  {!editing && (
                    <p className="text-xs text-muted-foreground mt-1">Employee ID auto-generated (next: EMP0108, EMP0109, …).</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Department *</label>
                  <select
                    value={form.department_id ?? ''}
                    onChange={(e) => updateField('department_id', Number(e.target.value))}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  {errors.department_id && <p className="text-xs text-destructive mt-1">{errors.department_id}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Specialization</label>
                  <Input value={form.specialization ?? ''} onChange={(e) => updateField('specialization', e.target.value || null)} placeholder="Machine Learning" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Phone Number</label>
                  <Input value={form.phone_number ?? ''} onChange={(e) => updateField('phone_number', e.target.value || null)} placeholder="+961 70 123 456" />
                  {errors.phone_number && <p className="text-xs text-destructive mt-1">{errors.phone_number}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Contact Email</label>
                  <Input type="email" value={form.contact_email ?? ''} onChange={(e) => updateField('contact_email', e.target.value || null)} placeholder="prof.firstname@iul.edu.lb" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Hire Date</label>
                  <Input type="date" value={form.hire_date ?? ''} onChange={(e) => updateField('hire_date', e.target.value || null)} />
                  {errors.hire_date && <p className="text-xs text-destructive mt-1">{errors.hire_date}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Office Location</label>
                  <Input value={form.office_location ?? ''} onChange={(e) => updateField('office_location', e.target.value || null)} placeholder="E-301" />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Office Hours</label>
                <Input value={form.office_hours ?? ''} onChange={(e) => updateField('office_hours', e.target.value || null)} placeholder="Mon 10:00–12:00, Wed 14:00–16:00" />
              </div>

              <div>
                <label className="text-sm font-medium">Bio</label>
                <Textarea
                  value={form.bio ?? ''}
                  onChange={(e) => updateField('bio', e.target.value || null)}
                  rows={3}
                  placeholder="Short professional description shown to students"
                />
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending}>
                {editing ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={promoting !== null} onOpenChange={(open) => { if (!open) setPromoting(null) }}>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                Promote {promoting?.first_name} {promoting?.last_name} to Dean
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="bg-muted/50 rounded-md p-3 text-sm text-muted-foreground">
                Auto-filled: faculty (from department), appointment date, term start.
                Personal info copied from professor record — adjust if needed.
              </div>

              <div>
                <label className="text-sm font-medium">Title *</label>
                <select
                  value={promoteForm.title}
                  onChange={(e) => setPromoteForm({ ...promoteForm, title: e.target.value })}
                  className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                >
                  <option>Dean</option>
                  <option>Associate Dean</option>
                  <option>Acting Dean</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Office Location</label>
                  <Input
                    value={promoteForm.office_location ?? ''}
                    onChange={(e) => setPromoteForm({ ...promoteForm, office_location: e.target.value || null })}
                    placeholder="F-100"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Office Hours</label>
                  <Input
                    value={promoteForm.office_hours ?? ''}
                    onChange={(e) => setPromoteForm({ ...promoteForm, office_hours: e.target.value || null })}
                    placeholder="Mon/Wed 14:00–16:00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Phone Number</label>
                  <Input
                    value={promoteForm.phone_number ?? ''}
                    onChange={(e) => setPromoteForm({ ...promoteForm, phone_number: e.target.value || null })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Contact Email</label>
                  <Input
                    type="email"
                    value={promoteForm.contact_email ?? ''}
                    onChange={(e) => setPromoteForm({ ...promoteForm, contact_email: e.target.value || null })}
                    placeholder="dean.engineering@iul.edu.lb"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Must be role-based (e.g., dean.faculty@iul.edu.lb), not personal.
                  </p>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Bio</label>
                <Textarea
                  rows={3}
                  value={promoteForm.bio ?? ''}
                  onChange={(e) => setPromoteForm({ ...promoteForm, bio: e.target.value || null })}
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promoteForm.continue_teaching}
                  onChange={(e) => setPromoteForm({ ...promoteForm, continue_teaching: e.target.checked })}
                  className="size-4"
                />
                <span className="text-sm">Will continue teaching as a professor</span>
              </label>
              <p className="text-xs text-muted-foreground -mt-2 ml-6">
                If unchecked, the professor record will be marked inactive (but kept for history).
              </p>

              {promoteError && <p className="text-sm text-destructive">{promoteError}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPromoting(null)}>Cancel</Button>
              <Button onClick={() => void handlePromote()} disabled={promoteMut.isPending}>
                Promote
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Professor</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the professor account. Their courses will have the instructor cleared. This cannot be undone.
              </AlertDialogDescription>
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
