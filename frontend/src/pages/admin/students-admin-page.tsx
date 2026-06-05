import { useState, useEffect } from 'react'
import {
  useAdminStudents, useDepartments, useCreateStudent, useUpdateStudent,
} from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Plus, Pencil, Search, CheckCircle2, Users, UserCheck, GraduationCap, Building2, Hash, Phone, Calendar } from 'lucide-react'
import type {
  AdminStudent, StudentCreatePayload, StudentUpdatePayload,
  AcademicStatus, Gender,
} from '@/types'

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
const STEEL = '#4d6b80'
const CLAY = '#b06848'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const STATUS_ACCENT: Record<string, string> = {
  active: GREEN,
  graduated: STEEL,
  on_leave: GOLD,
  suspended: CLAY,
  withdrawn: RED,
}
const statusAccent = (s: AcademicStatus | null) => (s ? STATUS_ACCENT[s] ?? NAVY_SOFT : NAVY_SOFT)
const initialsOf = (a: string, b: string) => `${a?.[0] ?? ''}${b?.[0] ?? ''}`.toUpperCase()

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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Directory
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Students</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage student records</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Student
          </button>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: Users, label: 'Total', value: students.length, accent: STEEL },
            { icon: UserCheck, label: 'Active', value: students.filter((s) => s.academic_status === 'active').length, accent: GREEN },
            { icon: GraduationCap, label: 'Graduated', value: students.filter((s) => s.academic_status === 'graduated').length, accent: GOLD },
          ].map(({ icon: Icon, label, value, accent }) => (
            <div key={label} className="relative rounded-2xl p-4 overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}>
              <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(accent, 16), color: accent }}>
                  <Icon className="size-5" />
                </div>
                <div>
                  <p className="text-2xl font-serif leading-none" style={{ color: NAVY_DARK }}>{value}</p>
                  <p className="text-[10px] tracking-[0.16em] uppercase font-semibold mt-1" style={{ color: TEXT_MUTED }}>{label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Search + filter */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4" style={{ color: TEXT_MUTED }} />
            <Input
              placeholder="Search by student number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="h-9 rounded-lg px-3 text-sm min-w-[200px]"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
          >
            <option value="all">All departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <Users className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No students found</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Try a different search or filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((s) => {
              const acc = statusAccent(s.academic_status)
              return (
                <div
                  key={s.id}
                  className="group relative rounded-2xl p-4 pl-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; e.currentTarget.style.borderColor = tint(acc, 55) }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
                >
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${acc}, ${tint(acc, 60)})` }} />
                  <div className="flex items-start gap-3.5">
                    <div className="size-12 rounded-full flex items-center justify-center flex-shrink-0 text-white font-semibold text-sm" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
                      {initialsOf(s.first_name, s.last_name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif text-base truncate" style={{ color: NAVY_DARK }}>{s.first_name} {s.last_name}</h3>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: acc, backgroundColor: tint(acc, 16) }}>
                          {(s.academic_status ?? 'unknown').replace('_', ' ')}
                        </span>
                      </div>
                      <p className="inline-flex items-center gap-1 text-[12px] font-mono font-bold mt-0.5" style={{ color: GOLD }}>
                        <Hash className="size-3" />{s.student_number}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs" style={{ color: TEXT_MUTED }}>
                        <span className="inline-flex items-center gap-1.5"><Building2 className="size-3.5" style={{ color: NAVY_SOFT }} />{s.department_name ?? '—'}</span>
                        <span className="inline-flex items-center gap-1.5"><Calendar className="size-3.5" style={{ color: NAVY_SOFT }} />{s.enrollment_year}</span>
                        {s.phone_number && <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" style={{ color: NAVY_SOFT }} />{s.phone_number}</span>}
                      </div>
                    </div>
                    <button
                      onClick={() => openEdit(s)}
                      className="size-8 rounded-lg inline-flex items-center justify-center flex-shrink-0 transition-colors"
                      style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}
                      title="Edit student"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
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
                style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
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
