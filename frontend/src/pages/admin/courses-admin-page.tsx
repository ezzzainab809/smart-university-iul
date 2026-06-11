import { useState } from 'react'
import {
  useAdminCourses, useDepartments, useCreateCourse, useUpdateCourse, useDeleteCourse,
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
import { Plus, Pencil, Trash2, Search, BookOpen, Layers, Building2, Award } from 'lucide-react'
import type { AdminCourse, CoursePayload } from '@/types'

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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Catalog
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Courses</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage university courses</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Course
          </button>
        </div>

        {/* Stat strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { icon: BookOpen, label: 'Total', value: courses.length, accent: STEEL },
            { icon: Layers, label: 'Active', value: courses.filter((c) => c.is_active).length, accent: GREEN },
            { icon: Building2, label: 'Departments', value: new Set(courses.map((c) => c.department_id)).size, accent: NAVY_SOFT },
            { icon: Award, label: 'Total Credits', value: courses.reduce((s, c) => s + (c.credits ?? 0), 0), accent: GOLD },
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

        {/* Search */}
        <div className="relative mb-5">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4" style={{ color: TEXT_MUTED }} />
          <Input placeholder="Search courses..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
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
                    {['Code', 'Name', 'Credits', 'Department', 'Offered', 'Status', ''].map((h, i) => (
                      <th key={i} className={`px-4 py-3 text-[11px] tracking-[0.1em] uppercase font-semibold ${i === 6 ? 'text-right' : 'text-left'}`} style={{ color: NAVY_SOFT }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-10" style={{ color: TEXT_MUTED }}>No courses found.</td></tr>
                  ) : filtered.map((c, idx) => (
                    <tr
                      key={c.id}
                      style={idx < filtered.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = CARD_SOFT)}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td className="px-4 py-3 font-mono font-bold" style={{ color: GOLD }}>{c.code}</td>
                      <td className="px-4 py-3 font-serif" style={{ color: NAVY_DARK }}>{c.name}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-md text-xs font-semibold" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>{c.credits}</span>
                      </td>
                      <td className="px-4 py-3" style={{ color: TEXT_MUTED }}>{c.department_name}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {c.offered_seasons.length ? c.offered_seasons.map((s) => (
                            <span key={s} className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ color: NAVY_SOFT, backgroundColor: tint(NAVY_SOFT, 12) }}>{s}</span>
                          )) : <span style={{ color: TEXT_MUTED }}>—</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={c.is_active ? { color: GREEN, backgroundColor: tint(GREEN, 16) } : { color: TEXT_MUTED, backgroundColor: CARD_SOFT }}>
                          <span className="size-1.5 rounded-full" style={{ backgroundColor: c.is_active ? GREEN : TEXT_MUTED }} />
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(c)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}><Pencil className="size-3.5" /></button>
                          <button onClick={() => setDeleteId(c.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}><Trash2 className="size-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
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
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending} style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>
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
