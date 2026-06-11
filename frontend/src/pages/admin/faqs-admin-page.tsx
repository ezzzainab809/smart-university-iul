import { useState } from 'react'
import {
  useAdminFAQs, useCreateFAQ, useUpdateFAQ, useDeleteFAQ,
} from '@/hooks/queries/use-admin-queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Plus, Pencil, Trash2, ChevronDown, HelpCircle } from 'lucide-react'
import type { FAQ, FAQPayload } from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const TEXT_BODY = 'var(--iul-text-body)'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

const STATIC_CATEGORIES = ['administrative', 'academic', 'student_services', 'registration']

const emptyForm: FAQPayload = { question: '', answer: '', category: 'administrative' }

export default function FAQsAdminPage() {
  const { data: faqs = [], isLoading } = useAdminFAQs()
  const createMut = useCreateFAQ()
  const updateMut = useUpdateFAQ()
  const deleteMut = useDeleteFAQ()

  const [category, setCategory] = useState('all')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [editing, setEditing] = useState<FAQ | null>(null)
  const [form, setForm] = useState<FAQPayload>(emptyForm)

  const categoryKey = (s: string | null | undefined) => (s ?? '').toLowerCase()

const CATEGORIES = [
  'all',
  ...Array.from(
    new Set([
      ...STATIC_CATEGORIES,
      ...faqs.map((f) => categoryKey(f.category)).filter(Boolean),
    ]),
  ),
]

const filtered = category === 'all'
  ? faqs
  : faqs.filter((f) => categoryKey(f.category) === category)


  const openCreate = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true) }
  const openEdit = (f: FAQ) => {
    setEditing(f)
    setForm({ question: f.question, answer: f.answer, category: f.category })
    setDialogOpen(true)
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
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
              style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
              Knowledge Base
            </span>
            <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
              <span className="italic" style={{ color: GOLD }}>FAQs</span>
            </h1>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Manage frequently asked questions</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-[13px] font-semibold text-white transition-all hover:shadow-md hover:-translate-y-0.5 flex-shrink-0"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
          >
            <Plus className="size-4" /> Add FAQ
          </button>
        </div>

        {/* Category filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map((c) => {
            const active = category === c
            return (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className="text-[12px] font-semibold capitalize px-3 py-1.5 rounded-full transition-all"
                style={active
                  ? { background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }
                  : { color: NAVY_SOFT, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
              >
                {c === 'all' ? 'All' : c.replace('_', ' ')}
              </button>
            )
          })}
        </div>

        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6" style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <HelpCircle className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No FAQs in this category</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Add one with the button above.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((f) => {
              const open = expanded === f.id
              return (
                <Collapsible key={f.id} open={open} onOpenChange={(o) => setExpanded(o ? f.id : null)}>
                  <div
                    className="rounded-2xl overflow-hidden transition-shadow"
                    style={{ backgroundColor: CARD, border: `1px solid ${open ? tint(GOLD, 50) : BORDER}`, boxShadow: open ? '0 10px 26px -16px rgba(31,42,56,0.28)' : '0 1px 3px rgba(31,42,56,0.04)' }}
                  >
                    <CollapsibleTrigger asChild>
                      <div className="p-4 cursor-pointer flex items-center gap-3">
                        <div className="size-8 rounded-lg flex items-center justify-center flex-shrink-0 font-serif font-bold text-sm" style={{ backgroundColor: tint(GOLD, 16), color: GOLD }}>Q</div>
                        <span className="text-sm font-semibold flex-1 min-w-0" style={{ color: NAVY_DARK }}>{f.question}</span>
                        <span className="text-[10px] font-semibold capitalize px-2 py-0.5 rounded-full hidden sm:inline" style={{ color: NAVY_SOFT, backgroundColor: tint(NAVY_SOFT, 12) }}>{f.category.replace('_', ' ')}</span>
                        <button onClick={(e) => { e.stopPropagation(); openEdit(f) }} className="size-7 rounded-md inline-flex items-center justify-center flex-shrink-0" style={{ color: NAVY_SOFT }}><Pencil className="size-3.5" /></button>
                        <button onClick={(e) => { e.stopPropagation(); setDeleteId(f.id) }} className="size-7 rounded-md inline-flex items-center justify-center flex-shrink-0" style={{ color: RED }}><Trash2 className="size-3.5" /></button>
                        <ChevronDown className="size-4 flex-shrink-0 transition-transform" style={{ color: TEXT_MUTED, transform: open ? 'rotate(180deg)' : undefined }} />
                      </div>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="px-4 pb-4 pt-0">
                        <div className="ml-11 pl-3 text-sm leading-relaxed" style={{ borderLeft: `2px solid ${tint(GOLD, 50)}`, color: TEXT_BODY }}>
                          {f.answer}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              )
            })}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? 'Edit FAQ' : 'New FAQ'}</DialogTitle></DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <label className="text-sm font-medium">Question</label>
                <Input value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Answer</label>
                <Textarea value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} rows={4} />
              </div>
              <div>
                <label className="text-sm font-medium">Category</label>
                 <select
                   value={form.category}
                   onChange={(e) => setForm({ ...form, category: e.target.value })}
                   className="w-full h-9 border border-input rounded-md px-3 text-sm bg-background capitalize"
               >
                {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                 <option key={c} value={c}>{c.replace('_', ' ')}</option>
             ))}
              </select>

              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending} style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>{editing ? 'Update' : 'Create'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete FAQ</AlertDialogTitle>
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
