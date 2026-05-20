import { useState } from 'react'
import {
  useAdminFAQs, useCreateFAQ, useUpdateFAQ, useDeleteFAQ,
} from '@/hooks/queries/use-admin-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
import { Plus, Pencil, Trash2, ChevronDown } from 'lucide-react'
import type { FAQ, FAQPayload } from '@/types'
import { cn } from '@/lib/utils'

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
      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">FAQs</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Manage frequently asked questions</p>
          </div>
          <Button onClick={openCreate} className="gap-2"><Plus className="size-4" /> Add FAQ</Button>
        </div>

        {/* Category filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map((c) => (
            <Badge
              key={c}
              variant={category === c ? 'default' : 'outline'}
              className="cursor-pointer capitalize"
              onClick={() => setCategory(c)}
            >
              {c === 'all' ? 'All' : c.replace('_', ' ')}
            </Badge>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
        ) : (
          <div className="space-y-2">
            {filtered.map((f) => (
              <Collapsible key={f.id} open={expanded === f.id} onOpenChange={(open) => setExpanded(open ? f.id : null)}>
                <Card>
                  <CollapsibleTrigger asChild>
                    <CardContent className="p-4 cursor-pointer flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1">
                        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', expanded === f.id && 'rotate-180')} />
                        <span className="text-sm font-medium text-foreground">{f.question}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="capitalize text-xs">{f.category.replace('_', ' ')}</Badge>
                        <Button variant="ghost" size="icon-xs" onClick={(e) => { e.stopPropagation(); openEdit(f) }}><Pencil className="size-3.5" /></Button>
                        <Button variant="ghost" size="icon-xs" onClick={(e) => { e.stopPropagation(); setDeleteId(f.id) }}><Trash2 className="size-3.5 text-destructive" /></Button>
                      </div>
                    </CardContent>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-4 pb-4 pt-0">
                      <p className="text-sm text-muted-foreground pl-6">{f.answer}</p>
                    </div>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            ))}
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
              <Button onClick={() => void handleSubmit()} disabled={createMut.isPending || updateMut.isPending}>{editing ? 'Update' : 'Create'}</Button>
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
