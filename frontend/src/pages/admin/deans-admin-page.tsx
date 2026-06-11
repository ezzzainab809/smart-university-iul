import { useState, useEffect } from 'react'
import {
  useAdminDeans, useFaculties, useCreateDean, useUpdateDean, useDeleteDean,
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
import { Plus, Pencil, Trash2, Search, CheckCircle2, Landmark, Building2, Hash, CalendarRange } from 'lucide-react'
import type {
  AdminDean, DeanCreatePayload, DeanUpdatePayload,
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Leadership
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Deans</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage faculty leadership</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Dean
          </button>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: Landmark, label: 'Total Deans', value: deans.length, accent: GOLD },
            { icon: CheckCircle2, label: 'Active', value: deans.filter((d) => d.is_active).length, accent: GREEN },
            { icon: Building2, label: 'Faculties', value: new Set(deans.map((d) => d.faculty_id)).size, accent: STEEL },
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
              placeholder="Search by name or employee ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="h-9 rounded-lg px-3 text-sm min-w-[200px]"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, color: NAVY_DARK }}
          >
            <option value="all">All faculties</option>
            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <Landmark className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No deans found</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Try a different search or filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filtered.map((d) => {
              const acc = d.is_active ? GOLD : RED
              return (
                <div
                  key={d.id}
                  className="group relative rounded-2xl p-4 pl-5 overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; e.currentTarget.style.borderColor = tint(acc, 55) }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
                >
                  <span className="absolute top-0 left-0 h-full w-1.5" style={{ background: `linear-gradient(to bottom, ${acc}, ${tint(acc, 60)})` }} />
                  <div className="flex items-start gap-3.5">
                    <div className="relative flex-shrink-0">
                      <div className="size-12 rounded-full flex items-center justify-center text-white font-semibold text-sm" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
                        {initialsOf(d.first_name, d.last_name)}
                      </div>
                      <span className="absolute -bottom-1 -right-1 size-5 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${GOLD}, #9a7a55)`, border: `2px solid ${CARD}` }}>
                        <Landmark className="size-2.5 text-white" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif text-base truncate" style={{ color: NAVY_DARK }}>{d.first_name} {d.last_name}</h3>
                        <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: STEEL, backgroundColor: tint(STEEL, 16) }}>{d.title}</span>
                        {!d.is_active && <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: RED, backgroundColor: tint(RED, 12) }}>Inactive</span>}
                      </div>
                      <p className="inline-flex items-center gap-1 text-[12px] font-mono font-bold mt-0.5" style={{ color: GOLD }}>
                        <Hash className="size-3" />{d.employee_id}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs" style={{ color: TEXT_MUTED }}>
                        <span className="inline-flex items-center gap-1.5"><Building2 className="size-3.5" style={{ color: NAVY_SOFT }} />{d.faculty_name ?? '—'}</span>
                        <span className="inline-flex items-center gap-1.5"><CalendarRange className="size-3.5" style={{ color: NAVY_SOFT }} />{d.term_start}{d.term_end ? ` → ${d.term_end}` : ' → present'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button onClick={() => openEdit(d)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center transition-colors" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
                        <Pencil className="size-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(d.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center transition-colors hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}>
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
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
              style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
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
