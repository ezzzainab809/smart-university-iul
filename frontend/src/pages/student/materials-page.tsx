import { useStudentMaterials } from '@/hooks/queries/use_materials_queries'
import { openMaterial } from '@/api/materials'
import type { CourseMaterial } from '@/types'
import { Skeleton } from '@/components/ui/skeleton'
import { FileText, Eye, BookOpen, Calendar, User, HardDrive } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_BODY = 'var(--iul-text-body)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

function fmtSize(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}
function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
function fileExt(name: string): string {
  const m = name.trim().match(/\.([a-z0-9]+)$/i)
  return m ? m[1]!.toUpperCase() : 'FILE'
}

export default function StudentMaterialsPage() {
  const { data: materials = [], isLoading } = useStudentMaterials()

  const byCourse = new Map<number, { code: string | null; name: string | null; list: CourseMaterial[] }>()
  for (const m of materials) {
    if (!byCourse.has(m.course_id)) {
      byCourse.set(m.course_id, { code: m.course_code, name: m.course_name, list: [] })
    }
    byCourse.get(m.course_id)!.list.push(m)
  }

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Resources
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Course <span className="italic" style={{ color: GOLD }}>Materials</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
            PDFs your professors have uploaded for the courses you're enrolled in.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
          </div>
        ) : materials.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
            style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <div className="size-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CARD_SOFT }}>
              <BookOpen className="size-6" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>No materials posted yet</p>
            <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>Anything your professors upload will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {[...byCourse.entries()].map(([cid, group]) => (
              <section
                key={cid}
                className="relative rounded-2xl overflow-hidden"
                style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
              >
                <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
                {/* Course header */}
                <div className="px-5 py-3.5 flex items-center gap-3" style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: CARD_SOFT }}>
                  <span className="font-mono text-[13px] font-bold" style={{ color: GOLD }}>{group.code ?? '—'}</span>
                  <span className="font-serif text-base truncate" style={{ color: NAVY_DARK }}>{group.name}</span>
                  <span className="ml-auto text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0" style={{ color: NAVY_SOFT, backgroundColor: CARD, border: `1px solid ${BORDER}` }}>
                    {group.list.length} {group.list.length === 1 ? 'file' : 'files'}
                  </span>
                </div>

                <ul>
                  {group.list.map((m, i) => (
                    <li
                      key={m.id}
                      className="px-5 py-4 flex items-start gap-4 transition-colors"
                      style={i < group.list.length - 1 ? { borderBottom: `1px solid ${BORDER}` } : undefined}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = CARD_SOFT)}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* File icon tile with extension badge */}
                      <div className="relative flex-shrink-0">
                        <div className="size-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: tint(GOLD, 16), color: GOLD, border: `1px solid ${tint(GOLD, 36)}` }}>
                          <FileText className="size-5" />
                        </div>
                        <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[7px] tracking-wider font-bold px-1 py-0.5 rounded text-white" style={{ backgroundColor: NAVY }}>
                          {fileExt(m.filename)}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-base truncate" style={{ color: NAVY_DARK }}>{m.title}</p>
                        {m.description && <p className="text-xs mt-0.5" style={{ color: TEXT_BODY }}>{m.description}</p>}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px]" style={{ color: TEXT_MUTED }}>
                          <span className="inline-flex items-center gap-1"><HardDrive className="size-3" />{fmtSize(m.size_bytes)}</span>
                          <span className="inline-flex items-center gap-1"><Calendar className="size-3" />{fmtDate(m.uploaded_at)}</span>
                          {m.uploader_name && <span className="inline-flex items-center gap-1"><User className="size-3" />{m.uploader_name}</span>}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void openMaterial(m.id)}
                        className="h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 text-white flex-shrink-0 transition-all hover:shadow-md hover:-translate-y-0.5"
                        style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
                      >
                        <Eye className="size-4" /> View
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
