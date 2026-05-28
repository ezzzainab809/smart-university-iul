import { useStudentMaterials } from '@/hooks/queries/use_materials_queries'
import { openMaterial } from '@/api/materials'
import type { CourseMaterial } from '@/types'
import { FileText, Eye, BookOpen } from 'lucide-react'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

function fmtSize(b: number): string {
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
  })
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
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
          RESOURCES · YOUR COURSES
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
          Course Materials
        </h1>
        <p style={{ color: TEXT_BODY }}>
          PDFs your professors have uploaded for the courses you're enrolled in.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading…</p>
      ) : materials.length === 0 ? (
        <div className="py-16 text-center rounded-sm" style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}>
          <BookOpen className="size-8 mx-auto mb-3" style={{ color: IUL_ACCENT_DARK }} />
          <p className="text-sm" style={{ color: TEXT_BODY }}>No materials posted yet.</p>
          <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>
            Anything your professors upload will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {[...byCourse.entries()].map(([cid, group]) => (
            <section
              key={cid}
              className="rounded-sm overflow-hidden"
              style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}` }}
            >
              <div
                className="px-5 py-3 flex items-center gap-3"
                style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: 'rgba(219,208,190,0.18)' }}
              >
                <span className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ color: IUL_NAVY }}>
                  {group.code ?? '—'}
                </span>
                <span className="text-sm" style={{ color: TEXT_BODY }}>{group.name}</span>
                <span className="ml-auto text-xs" style={{ color: TEXT_MUTED }}>
                  {group.list.length} {group.list.length === 1 ? 'file' : 'files'}
                </span>
              </div>
              <ul className="divide-y" style={{ borderColor: BORDER }}>
                {group.list.map((m) => (
                  <li key={m.id} className="px-5 py-4 flex items-start gap-4">
                    <div className="size-10 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: 'rgba(219,208,190,0.4)' }}>
                      <FileText className="size-5" style={{ color: IUL_ACCENT_DARK }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate" style={{ color: IUL_NAVY_DARK }}>{m.title}</p>
                      {m.description && (
                        <p className="text-xs mt-0.5" style={{ color: TEXT_BODY }}>{m.description}</p>
                      )}
                      <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>
                        {m.filename} · {fmtSize(m.size_bytes)} · uploaded {fmtDate(m.uploaded_at)}
                        {m.uploader_name && ` · by ${m.uploader_name}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openMaterial(m.id)}
                      className="h-9 px-3 rounded-md text-sm inline-flex items-center gap-1.5 text-white flex-shrink-0"
                      style={{ backgroundColor: IUL_NAVY }}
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
  )
}
