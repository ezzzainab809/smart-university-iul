import { useState, useEffect } from 'react'
import {
  useAdminStudents, useDepartments, useCreateStudent, useUpdateStudent,
} from '@/hooks/queries/use-admin-queries'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Plus, Pencil, Search, CheckCircle2 } from 'lucide-react'
import type {
  AdminStudent, StudentCreatePayload, StudentUpdatePayload,
  AcademicStatus, Gender,
} from '@/types'

const ACADEMIC_STATUSES: AcademicStatus[] = [
  'active', 'on_leave', 'suspended', 'graduated', 'withdrawn',
]
const GENDERS: Gender[] = ['male', 'female']

const emptyCreate: StudentCreatePayload = {
  email: '',
  password: '',
  first_name: '',
  last_name: '',
  student_number: '',
  enrollment_year: new Date().getFullYear(),
  department_id: null,
  degree_plan_id: null,
  rfid_tag: null,
  academic_status: 'active',
  phone_number: null,
  date_of_birth: null,
  expected_graduation_year: null,
  gender: null,
}

const statusBadgeVariant = (s: AcademicStatus | null) => {
  switch (s) {
    case 'active': return 'default'
    case 'graduated': return 'secondary'
    case 'on_leave': return 'outline'
    case 'suspended':
    case 'withdrawn': return 'destructive'
    default: return 'outline'
  }
}

const UNIVERSITY_EMAIL_DOMAIN = '@iul.edu.lb'
const NAME_REGEX = /^[A-Za-z؀-ۿ\s'-]+$/
const STUDENT_NUMBER_REGEX = /^\d{7}$/
const LEBANESE_PHONE_REGEX = /^(\+961|961|0)\d{7,8}$/

type FormErrors = Partial<Record<keyof StudentCreatePayload, string>>

function validateForm(
  form: StudentCreatePayload,
  isEdit: boolean,
): FormErrors {
  const errs: FormErrors = {}
  const currentYear = new Date().getFullYear()

  if (!isEdit) {
    if (!form.email) errs.email = 'Email is required'
    else if (!form.email.toLowerCase().endsWith(UNIVERSITY_EMAIL_DOMAIN))
      errs.email = `Email must use the ${UNIVERSITY_EMAIL_DOMAIN} domain`

    if (!form.password) errs.password = 'Password is required'
    else if (form.password.length < 8)
      errs.password = 'Password must be at least 8 characters'
    else if (!/[A-Za-z]/.test(form.password))
      errs.password = 'Password must contain at least one letter'
    else if (!/\d/.test(form.password))
      errs.password = 'Password must contain at least one number'
  }

  if (!form.first_name) errs.first_name = 'First name is required'
  else if (!NAME_REGEX.test(form.first_name))
    errs.first_name = 'Only letters, spaces, hyphens, apostrophes allowed'

  if (!form.last_name) errs.last_name = 'Last name is required'
  else if (!NAME_REGEX.test(form.last_name))
    errs.last_name = 'Only letters, spaces, hyphens, apostrophes allowed'

  if (isEdit) {
    if (!form.student_number) errs.student_number = 'Student number is required'
    else if (!STUDENT_NUMBER_REGEX.test(form.student_number))
      errs.student_number = 'Must be exactly 7 digits (e.g., 2026001)'
  }

  if (!form.enrollment_year) errs.enrollment_year = 'Enrollment year is required'
  else if (
    form.enrollment_year < currentYear - 10 ||
    form.enrollment_year > currentYear + 1
  )
    errs.enrollment_year = `Must be between ${currentYear - 10} and ${currentYear + 1}`

  if (form.phone_number) {
    const normalized = form.phone_number.replace(/[\s\-()]/g, '')
    if (!LEBANESE_PHONE_REGEX.test(normalized))
      errs.phone_number = 'Must be a valid Lebanese number (e.g., +961 70 123 456)'
  }

  if (form.date_of_birth) {
    const dob = new Date(form.date_of_birth)
    const today = new Date()
    if (dob > today) errs.date_of_birth = 'Date of birth cannot be in the future'
    else {
      const age = today.getFullYear() - dob.getFullYear() -
        (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0)
      if (age < 18) errs.date_of_birth = 'Student must be at least 18 years old'
      else if (age > 60) errs.date_of_birth = 'Date of birth seems too far in the past'
    }
  }

  if (form.expected_graduation_year != null) {
    if (
      form.expected_graduation_year < currentYear - 2 ||
      form.expected_graduation_year > currentYear + 10
    )
      errs.expected_graduation_year = `Must be between ${currentYear - 2} and ${currentYear + 10}`
    else if (
      form.enrollment_year &&
      form.expected_graduation_year <= form.enrollment_year
    )
      errs.expected_graduation_year = 'Must be after enrollment year'
  }

  return errs
}

export default function StudentsAdminPage() {
  const { data: students = [], isLoading } = useAdminStudents()
  const { data: departments = [] } = useDepartments()
  const createMut = useCreateStudent()
  const updateMut = useUpdateStudent()

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<number | 'all'>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminStudent | null>(null)
  const [form, setForm] = useState<StudentCreatePayload>(emptyCreate)
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!successMessage) return
    const timer = setTimeout(() => setSuccessMessage(null), 3000)
    return () => clearTimeout(timer)
  }, [successMessage])

  const updateField = <K extends keyof StudentCreatePayload>(
    key: K,
    value: StudentCreatePayload[K],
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

  const filtered = students.filter((s) => {
    const matchesSearch = s.student_number.toLowerCase().includes(search.toLowerCase())
    const matchesDept = departmentFilter === 'all' || s.department_id === departmentFilter
    return matchesSearch && matchesDept
  })

  const openCreate = () => {
    setEditing(null)
    setForm(emptyCreate)
    setError(null)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (s: AdminStudent) => {
    setEditing(s)
    setForm({
      email: '',
      password: '',
      first_name: s.first_name,
      last_name: s.last_name,
      student_number: s.student_number,
      enrollment_year: s.enrollment_year,
      department_id: s.department_id,
      degree_plan_id: s.degree_plan_id,
      rfid_tag: null,
      academic_status: s.academic_status ?? 'active',
      phone_number: s.phone_number,
      date_of_birth: s.date_of_birth,
      expected_graduation_year: s.expected_graduation_year,
      gender: s.gender,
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
        const payload: StudentUpdatePayload = {
          first_name: form.first_name,
          last_name: form.last_name,
          student_number: form.student_number ?? undefined,
          enrollment_year: form.enrollment_year,
          department_id: form.department_id,
          degree_plan_id: form.degree_plan_id,
          academic_status: form.academic_status,
          phone_number: form.phone_number || null,
          date_of_birth: form.date_of_birth || null,
          expected_graduation_year: form.expected_graduation_year,
          gender: form.gender,
        }
        await updateMut.mutateAsync({ id: editing.id, payload })
        setSuccessMessage(`Student ${form.first_name} ${form.last_name} updated successfully.`)
      } else {
        const { student_number, ...rest } = form
        void student_number
        const created = await createMut.mutateAsync(rest)
        setSuccessMessage(`Student ${created.first_name} ${created.last_name} created with number ${created.student_number}.`)
      }
      setDialogOpen(false)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Something went wrong'
      setError(typeof msg === 'string' ? msg : 'Something went wrong')
    }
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
            <h1 className="text-2xl font-bold text-foreground">Students</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage student records</p>
          </div>
          <Button onClick={openCreate} className="gap-2">
            <Plus className="size-4" /> Add Student
          </Button>
        </div>

        <div className="flex gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by student number..."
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
                  <TableHead>Student #</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No students found.
                    </TableCell>
                  </TableRow>
                ) : filtered.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono font-semibold text-primary">{s.student_number}</TableCell>
                    <TableCell>{s.first_name} {s.last_name}</TableCell>
                    <TableCell>{s.department_name ?? '—'}</TableCell>
                    <TableCell>{s.enrollment_year}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(s.academic_status)}>
                        {s.academic_status ?? 'unknown'}
                      </Badge>
                    </TableCell>
                    <TableCell>{s.phone_number ?? '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon-xs" onClick={() => openEdit(s)}>
                        <Pencil className="size-3.5" />
                      </Button>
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
              <DialogTitle>{editing ? 'Edit Student' : 'Add Student'}</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {!editing && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Email *</label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="student@iul.edu.lb"
                    />
                    {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="text-sm font-medium">Password *</label>
                    <Input
                      type="password"
                      value={form.password}
                      onChange={(e) => updateField('password', e.target.value)}
                      placeholder="Min 8 chars, with letter & number"
                    />
                    {errors.password && <p className="text-xs text-destructive mt-1">{errors.password}</p>}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">First Name *</label>
                  <Input
                    value={form.first_name}
                    onChange={(e) => updateField('first_name', e.target.value)}
                  />
                  {errors.first_name && <p className="text-xs text-destructive mt-1">{errors.first_name}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Last Name *</label>
                  <Input
                    value={form.last_name}
                    onChange={(e) => updateField('last_name', e.target.value)}
                  />
                  {errors.last_name && <p className="text-xs text-destructive mt-1">{errors.last_name}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {editing && (
                  <div>
                    <label className="text-sm font-medium">Student Number *</label>
                    <Input
                      value={form.student_number ?? ''}
                      onChange={(e) => updateField('student_number', e.target.value)}
                      placeholder="2026001"
                      maxLength={7}
                    />
                    {errors.student_number && <p className="text-xs text-destructive mt-1">{errors.student_number}</p>}
                  </div>
                )}
                <div className={editing ? '' : 'col-span-2'}>
                  <label className="text-sm font-medium">Enrollment Year *</label>
                  <Input
                    type="number"
                    value={form.enrollment_year}
                    onChange={(e) => updateField('enrollment_year', Number(e.target.value))}
                  />
                  {errors.enrollment_year && <p className="text-xs text-destructive mt-1">{errors.enrollment_year}</p>}
                  {!editing && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Student number auto-generated from this year (e.g., 2026001, 2026002, …).
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Department</label>
                  <select
                    value={form.department_id ?? ''}
                    onChange={(e) => updateField(
                      'department_id',
                      e.target.value ? Number(e.target.value) : null,
                    )}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">— None —</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Academic Status</label>
                  <select
                    value={form.academic_status ?? 'active'}
                    onChange={(e) => updateField('academic_status', e.target.value as AcademicStatus)}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    {ACADEMIC_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Phone Number</label>
                  <Input
                    value={form.phone_number ?? ''}
                    onChange={(e) => updateField('phone_number', e.target.value || null)}
                    placeholder="+961 70 123 456"
                  />
                  {errors.phone_number && <p className="text-xs text-destructive mt-1">{errors.phone_number}</p>}
                </div>
                <div>
                  <label className="text-sm font-medium">Date of Birth</label>
                  <Input
                    type="date"
                    value={form.date_of_birth ?? ''}
                    onChange={(e) => updateField('date_of_birth', e.target.value || null)}
                  />
                  {errors.date_of_birth && <p className="text-xs text-destructive mt-1">{errors.date_of_birth}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Gender</label>
                  <select
                    value={form.gender ?? ''}
                    onChange={(e) => updateField('gender', (e.target.value || null) as Gender | null)}
                    className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background"
                  >
                    <option value="">— Not specified —</option>
                    {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Expected Graduation Year</label>
                  <Input
                    type="number"
                    value={form.expected_graduation_year ?? ''}
                    onChange={(e) => updateField(
                      'expected_graduation_year',
                      e.target.value ? Number(e.target.value) : null,
                    )}
                    placeholder="2030"
                  />
                  {errors.expected_graduation_year && (
                    <p className="text-xs text-destructive mt-1">{errors.expected_graduation_year}</p>
                  )}
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={() => void handleSubmit()}
                disabled={createMut.isPending || updateMut.isPending}
              >
                {editing ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
