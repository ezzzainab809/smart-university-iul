import { useState, useEffect } from 'react'
import {
  useAdminProfessors, useDepartments, useCreateProfessor, useUpdateProfessor, useDeleteProfessor,
  usePromoteToDean,
} from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, Search, CheckCircle2, Crown, Users, GraduationCap, Landmark, Building2, Hash } from 'lucide-react'
import type {
  AdminProfessor, ProfessorCreatePayload, ProfessorUpdatePayload, ProfessorTitle,
  PromoteToDeanPayload,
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
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`
const initialsOf = (a: string, b: string) => `${a?.[0] ?? ''}${b?.[0] ?? ''}`.toUpperCase()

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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Faculty
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Professors</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage faculty records</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Professor
          </button>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: Users, label: 'Total', value: professors.length, accent: STEEL },
            { icon: GraduationCap, label: 'Teaching', value: professors.filter((p) => p.is_teaching).length, accent: GREEN },
            { icon: Landmark, label: 'Deans', value: professors.filter((p) => p.roles?.includes('dean')).length, accent: GOLD },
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
              placeholder="Search by employee ID..."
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <GraduationCap className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No professors found</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Try a different search or filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((p) => {
              const isDean = p.roles?.includes('dean')
              const acc = isDean ? GOLD : p.is_teaching ? NAVY_SOFT : RED
              return (
                <div
                  key={p.id}
                  className="group relative rounded-2xl p-4 pl-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; e.currentTarget.style.borderColor = tint(acc, 55) }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
                >
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${acc}, ${tint(acc, 60)})` }} />
                  <div className="flex items-start gap-3.5">
                    <div className="relative flex-shrink-0">
                      <div className="size-12 rounded-full flex items-center justify-center text-white font-semibold text-sm" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
                        {initialsOf(p.first_name, p.last_name)}
                      </div>
                      {isDean && (
                        <span className="absolute -bottom-1 -right-1 size-5 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${GOLD}, #9a7a55)`, border: `2px solid ${CARD}` }}>
                          <Crown className="size-2.5 text-white" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif text-base truncate" style={{ color: NAVY_DARK }}>{p.first_name} {p.last_name}</h3>
                        {isDean && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>Dean</span>}
                        {!p.is_teaching && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: RED, backgroundColor: tint(RED, 12) }}>Inactive</span>}
                      </div>
                      <p className="inline-flex items-center gap-1 text-[12px] font-mono font-bold mt-0.5" style={{ color: GOLD }}>
                        <Hash className="size-3" />{p.employee_id}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs" style={{ color: TEXT_MUTED }}>
                        <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: STEEL }}>{p.title}</span>
                        <span className="inline-flex items-center gap-1.5"><Building2 className="size-3.5" style={{ color: NAVY_SOFT }} />{p.department_name ?? '—'}</span>
                      </div>
                      {p.specialization && <p className="text-xs mt-1 truncate" style={{ color: TEXT_MUTED }}>{p.specialization}</p>}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!isDean && (
                        <button onClick={() => openPromote(p)} title="Promote to Dean" className="size-8 rounded-lg inline-flex items-center justify-center transition-colors" style={{ color: GOLD, backgroundColor: tint(GOLD, 12), border: `1px solid ${tint(GOLD, 30)}` }}>
                          <Crown className="size-3.5" />
                        </button>
                      )}
                      <button onClick={() => openEdit(p)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center transition-colors" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
                        <Pencil className="size-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(p.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center transition-colors hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}>
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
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
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending} style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>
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
              <Button onClick={() => void handlePromote()} disabled={promoteMut.isPending} style={{ background: `linear-gradient(135deg, ${GOLD}, #9a7a55)`, color: '#fff' }}>
                <Crown className="size-3.5" /> Promote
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
