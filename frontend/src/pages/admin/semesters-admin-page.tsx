import { useState } from 'react'
import { isAxiosError } from 'axios'
import {
  useAdminSemesters,
  useCreateSemester,
  useDeleteSemester,
  useOpenSemester,
  useUpdateSemester,
} from '@/hooks/queries/use-registration-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  CalendarRange,
  Clock,
  Star,
  Leaf,
  Sprout,
  Sun,
  Snowflake,
  type LucideIcon,
} from 'lucide-react'
import type { AdminSemester, SemesterPayload } from '@/types'

const SEASON_OPTIONS = ['Fall', 'Spring', 'Summer', 'Winter'] as const

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

// Each season gets its own accent + icon for a decorative, recognisable card.
const SEASON_THEME: Record<string, { accent: string; icon: LucideIcon }> = {
  Fall: { accent: '#b06848', icon: Leaf },
  Spring: { accent: '#3f7355', icon: Sprout },
  Summer: { accent: '#b8946c', icon: Sun },
  Winter: { accent: '#4d6b80', icon: Snowflake },
}
const seasonOf = (type: string) => SEASON_THEME[type] ?? { accent: NAVY_SOFT, icon: CalendarRange }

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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div className="max-w-2xl">
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Academic Calendar
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>Semesters</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
              Manage the registration calendar. Use <span className="font-semibold">Open</span> to bulk-create sections for every course tagged with a season.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add Semester
          </button>
        </div>

        {openResult && (
          <Alert className="mb-4">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{openResult}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44 w-full rounded-2xl" />)}
          </div>
        ) : semesters.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <CalendarRange className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No semesters yet</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Click "Add Semester" to create one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {semesters.map((s) => {
              const season = seasonOf(s.type)
              const SeasonIcon = season.icon
              return (
                <div
                  key={s.id}
                  className="group relative rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${s.is_current ? tint(GOLD, 55) : BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)' }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)' }}
                >
                  <span className="absolute top-0 left-0 right-0 h-1" style={{ background: `linear-gradient(90deg, ${season.accent}, transparent)` }} />
                  <div className="p-5">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: tint(season.accent, 16), color: season.accent, border: `1px solid ${tint(season.accent, 36)}` }}>
                          <SeasonIcon className="size-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-serif text-lg" style={{ color: NAVY_DARK }}>{s.name}</h3>
                            {s.is_current && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>
                                <Star className="size-2.5" /> Current
                              </span>
                            )}
                          </div>
                          <p className="text-xs mt-0.5" style={{ color: season.accent }}>{s.type} · {s.year}</p>
                        </div>
                      </div>
                      {!s.is_current && (
                        <button
                          onClick={() => void handleSetCurrent(s)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg flex-shrink-0 transition-colors"
                          style={{ color: GOLD, backgroundColor: tint(GOLD, 12), border: `1px solid ${tint(GOLD, 30)}` }}
                          title="Mark as the current semester"
                        >
                          Set current
                        </button>
                      )}
                    </div>

                    {/* Detail rows */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2.5 text-xs" style={{ color: TEXT_MUTED }}>
                        <CalendarRange className="size-3.5 flex-shrink-0" style={{ color: NAVY_SOFT }} />
                        <span><span className="font-semibold" style={{ color: NAVY_DARK }}>Term</span> · {formatDate(s.start_date)} – {formatDate(s.end_date)}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs" style={{ color: TEXT_MUTED }}>
                        <Clock className="size-3.5 flex-shrink-0" style={{ color: NAVY_SOFT }} />
                        <span><span className="font-semibold" style={{ color: NAVY_DARK }}>Registration</span> · {formatDate(s.registration_opens_at)} – {formatDate(s.registration_closes_at)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
                      <button
                        onClick={() => void handleOpen(s)}
                        disabled={openMut.isPending}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold text-white transition-all hover:shadow-md disabled:opacity-50"
                        style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
                        title="Bulk-create sections for this semester"
                      >
                        <Play className="size-3.5" /> Open sections
                      </button>
                      <div className="ml-auto flex items-center gap-1">
                        <button onClick={() => openEdit(s)} title="Edit" className="size-8 rounded-lg inline-flex items-center justify-center" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}><Pencil className="size-3.5" /></button>
                        <button onClick={() => setDeleteId(s.id)} title="Delete" className="size-8 rounded-lg inline-flex items-center justify-center hover:bg-red-50" style={{ color: RED, border: `1px solid ${BORDER}` }}><Trash2 className="size-3.5" /></button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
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
                style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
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
