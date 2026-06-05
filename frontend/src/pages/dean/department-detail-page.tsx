import { useState } from 'react'
import { Link, useParams , useNavigate} from 'react-router-dom'
import {
  ArrowLeft, Building2, Users, Award,
  AlertTriangle, AlertCircle, UserCog, UserMinus, ArrowRightLeft, Check, X as XIcon,Trash2,
} from 'lucide-react'
import {
  useDeanDepartmentDetail,
  useFacultyDepartmentHeads, useFacultyProfessors,
  useReassignHead, useVacateHead, usePromoteHead, useDeleteDepartment,
} from '@/hooks/queries/use_dean_queries'
const C = {
  bgPage: 'var(--iul-bg-page)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  gold: 'var(--iul-gold)',
  goldDark: 'var(--iul-gold-dark)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
} as const

type Accent = { color: string; bg: string; tint: string }
const ACCENT_NAVY: Accent = { color: 'var(--iul-acc-navy)', bg: 'rgba(58, 85, 114, 0.12)',  tint: 'rgba(58, 85, 114, 0.05)' }
const ACCENT_GOLD: Accent = { color: 'var(--iul-acc-gold)', bg: 'rgba(184, 148, 108, 0.16)', tint: 'rgba(184, 148, 108, 0.06)' }
const ACCENT_SAGE: Accent = { color: 'var(--iul-acc-sage)', bg: 'rgba(122, 139, 110, 0.15)', tint: 'rgba(122, 139, 110, 0.05)' }
const ACCENT_CLAY: Accent = { color: 'var(--iul-acc-clay)', bg: 'rgba(176, 104, 72, 0.14)',  tint: 'rgba(176, 104, 72, 0.05)' }

function gpaAccent(gpa: number): Accent {
  if (gpa >= 3.3) return ACCENT_SAGE
  if (gpa >= 2.0) return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function DeanDepartmentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const did = id ? Number(id) : NaN
  const { data, isLoading, isError } = useDeanDepartmentDetail(did)

  const navigate = useNavigate()
  const [showDelete, setShowDelete] = useState(false)
  const [delErr, setDelErr] = useState<string | null>(null)
  const del = useDeleteDepartment()

  const handleDelete = async () => {
    if (!data) return
    setDelErr(null)
    try {
      await del.mutateAsync(data.department.id)
      navigate('/departments')
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setDelErr(typeof msg === 'string' ? msg : 'Something went wrong.')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="h-[160px] rounded-2xl animate-pulse mb-6"
            style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
          <div className="h-[400px] rounded-2xl animate-pulse"
            style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
        </div>
      </div>
    )
  }
  if (isError || !data) {
    return (
      <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
        <div className="max-w-6xl mx-auto px-6 py-12">
          <BackLink />
          <div className="rounded-2xl p-10 text-center mt-6"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <p className="text-sm" style={{ color: C.textMuted }}>
              Department not found in your faculty.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const accent = gpaAccent(data.stats.avg_gpa)

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-2">
          <BackLink />
          <button
            onClick={() => setShowDelete(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-lg transition-all hover:-translate-y-0.5"
            style={{ backgroundColor: ACCENT_CLAY.bg, color: ACCENT_CLAY.color }}
          >
            <Trash2 className="size-3.5" /> Delete department
          </button>
        </div>

        {/* Header hero */}
        <header
          className="relative mt-6 mb-8 rounded-2xl p-7 overflow-hidden"
          style={{ background: `linear-gradient(135deg, ${C.navyDark}, ${C.navy} 55%, ${C.navySoft})`, boxShadow: '0 14px 40px -16px rgba(31,42,56,0.55)' }}
        >
          {/* Decorative watermark */}
          <Building2
            aria-hidden
            className="absolute -right-6 -bottom-8 size-48 pointer-events-none"
            style={{ color: '#ffffff', opacity: 0.05 }}
          />
          <div className="relative flex items-start gap-5 flex-wrap">
            <div
              className="size-16 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)', color: '#fff', backdropFilter: 'blur(4px)' }}
            >
              <Building2 className="size-7" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: C.gold }}>
                Department profile
              </p>
              <div className="flex items-baseline gap-3 flex-wrap mb-2">
                <h1 className="font-serif" style={{ fontSize: 'clamp(1.625rem, 3vw, 2.125rem)', lineHeight: 1.1, color: '#ffffff' }}>
                  {data.department.code}
                </h1>
                {data.stats.at_risk_count > 0 && (
                  <span
                    className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded"
                    style={{ color: '#fff', backgroundColor: 'rgba(176, 104, 72, 0.6)' }}
                  >
                    <AlertTriangle className="size-3" />
                    {data.stats.at_risk_count} at risk
                  </span>
                )}
              </div>
              <h2 className="font-serif mb-3" style={{ fontSize: '1.125rem', lineHeight: 1.3, color: 'rgba(255,255,255,0.9)' }}>
                {data.department.name}
              </h2>
              {data.department.description && (
                <p className="text-[13px] mb-3 max-w-2xl" style={{ color: 'rgba(255,255,255,0.66)' }}>
                  {data.department.description}
                </p>
              )}
              <p className="text-[12px]" style={{ color: 'rgba(255,255,255,0.6)' }}>
                Head: {data.head ? (
                  <>
                    <strong style={{ color: 'rgba(255,255,255,0.92)' }}>{data.head.title} {data.head.name}</strong>
                    {data.head.term_start && <> · Term: {data.head.term_start}{data.head.term_end ? ` → ${data.head.term_end}` : ' → present'}</>}
                  </>
                ) : <em style={{ color: 'rgba(255,255,255,0.8)' }}>Vacant</em>}
              </p>
            </div>
            <div
              className="flex flex-col gap-2 px-5 py-4 rounded-xl flex-shrink-0 w-44"
              style={{ backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.16)' }}
            >
              <div className="flex items-center gap-2" style={{ color: '#fff' }}>
                <Award className="size-4" style={{ color: C.gold }} />
                <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none" style={{ color: 'rgba(255,255,255,0.7)' }}>
                  Avg GPA
                </p>
              </div>
              <p className="font-serif" style={{ fontSize: '2rem', lineHeight: 1, color: '#fff' }}>
                {data.stats.avg_gpa.toFixed(2)}
                <span className="text-[12px] font-sans" style={{ color: 'rgba(255,255,255,0.5)' }}> / 4.0</span>
              </p>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(0, Math.min(100, (data.stats.avg_gpa / 4) * 100))}%`, backgroundColor: accent.color }}
                />
              </div>
              <p className="text-[9px] tracking-[0.18em] uppercase font-semibold" style={{ color: 'rgba(255,255,255,0.7)' }}>
                {data.stats.avg_gpa >= 3.3 ? 'Strong standing' : data.stats.avg_gpa >= 2.0 ? 'Stable' : 'Needs attention'}
              </p>
            </div>
          </div>
        </header>
       <ManageHeadPanel
  deptId={data.department.id}
  deptCode={data.department.code}
  currentHeadName={data.head?.name ?? null}
/>

        {/* Professors */}
        <BandHeader
          icon={Users}
          eyebrow="Faculty"
          title="Professors in this department"
          count={data.professors.length}
        />
        <section className="mb-10">
          {data.professors.length === 0 ? (
            <div className="rounded-2xl p-8 text-center"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
            >
              <p className="text-sm" style={{ color: C.textMuted }}>No professors assigned.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.professors.map((p) => {
                const displayName = p.title?.startsWith('Dr.') || p.title?.startsWith('Prof.') ? p.title : `Dr. ${p.name}`
                return (
                  <div
                    key={p.id}
                    className="group relative rounded-2xl p-4 pl-5 flex items-center gap-4 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg"
                    style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 2px 12px -8px rgba(31,42,56,0.08)' }}
                  >
                    {/* accent strip */}
                    <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1" style={{ backgroundColor: ACCENT_NAVY.color }} />
                    {/* hover wash */}
                    <span
                      aria-hidden
                      className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none"
                      style={{ background: `linear-gradient(135deg, ${ACCENT_NAVY.tint}, transparent 65%)` }}
                    />
                    <div
                      className="relative size-12 rounded-xl flex items-center justify-center flex-shrink-0 text-white text-sm font-semibold transition-transform group-hover:scale-105"
                      style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, boxShadow: '0 6px 14px -6px rgba(31,42,56,0.5)' }}
                    >
                      {(p.name.split(' ').map(s => s[0]).join('') || '?').toUpperCase().slice(0, 2)}
                    </div>
                    <div className="relative min-w-0 flex-1">
                      <p className="text-[14px] font-semibold truncate" style={{ color: C.navyDark }}>
                        {displayName}
                      </p>
                      {p.specialization ? (
                        <span
                          className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ color: ACCENT_NAVY.color, backgroundColor: ACCENT_NAVY.bg }}
                        >
                          {p.specialization}
                        </span>
                      ) : (
                        <p className="text-[11px] italic truncate mt-1" style={{ color: C.textMuted }}>
                          No specialization listed
                        </p>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* At-risk roster */}
        <BandHeader
          icon={AlertTriangle}
          eyebrow="Intervention"
          title="At-risk students"
          count={data.at_risk_students.length}
          tone="clay"
        />
        <section className="mb-12">
          {data.at_risk_students.length === 0 ? (
            <div className="rounded-2xl p-8 text-center"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
            >
              <p className="text-sm" style={{ color: C.textMuted }}>
                No at-risk students in this department.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.at_risk_students.map((s) => {
                const reasons = String(s.reasons ?? '')
                  .split(/[;,]/)
                  .map((r) => r.trim())
                  .filter(Boolean)
                const initials = (s.name.split(' ').map((w) => w[0]).join('') || '?').toUpperCase().slice(0, 2)
                return (
                  <div
                    key={s.student_number}
                    className="group relative rounded-2xl p-4 pl-5 overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg"
                    style={{ backgroundColor: C.bgCard, border: `1px solid ${ACCENT_CLAY.bg}`, boxShadow: '0 2px 12px -8px rgba(176,104,72,0.18)' }}
                  >
                    <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: ACCENT_CLAY.color }} />
                    <span
                      aria-hidden
                      className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none"
                      style={{ background: `linear-gradient(135deg, ${ACCENT_CLAY.tint}, transparent 65%)` }}
                    />
                    <div className="relative flex items-start gap-3">
                      <div
                        className="size-11 rounded-xl flex items-center justify-center flex-shrink-0 text-[12px] font-semibold"
                        style={{ backgroundColor: ACCENT_CLAY.bg, color: ACCENT_CLAY.color }}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-[14px] font-semibold" style={{ color: C.navyDark }}>
                            {s.name}
                          </p>
                          <span
                            className="text-[9px] tracking-[0.18em] uppercase font-semibold px-1.5 py-0.5 rounded"
                            style={{ color: C.navyDark, backgroundColor: ACCENT_GOLD.bg }}
                          >
                            {s.year}
                          </span>
                        </div>
                        <p className="text-[10px] mt-0.5" style={{ color: C.textMuted }}>
                          #{s.student_number}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {reasons.length > 0 ? (
                            reasons.map((r, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-lg"
                                style={{ color: ACCENT_CLAY.color, backgroundColor: ACCENT_CLAY.tint, border: `1px solid ${ACCENT_CLAY.bg}` }}
                              >
                                <AlertCircle className="size-3 flex-shrink-0" />
                                {r}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px]" style={{ color: C.textBody }}>{s.reasons}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {showDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
            onClick={() => setShowDelete(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl p-6"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 8px 32px -8px rgba(31,42,56,0.2)' }}
            >
              <h3 className="font-serif mb-2" style={{ fontSize: '1.125rem', color: C.navyDark }}>
                Delete {data.department.code}?
              </h3>
              <p className="text-[13px] mb-4" style={{ color: C.textBody }}>
                This permanently removes the department and its HoD record.
                Refuses if the dept still has students, professors, or courses —
                move those first.
              </p>
              {delErr && (
                <p className="text-[12px] mb-3" style={{ color: ACCENT_CLAY.color }}>{delErr}</p>
              )}
              <div className="flex items-center gap-2">
                <button
                  disabled={del.isPending}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
                  style={{ backgroundColor: ACCENT_CLAY.color, color: '#fff' }}
                >
                  <Trash2 className="size-3.5" /> {del.isPending ? 'Deleting…' : 'Confirm delete'}
                </button>
                <button
                  onClick={() => setShowDelete(false)}
                  className="text-[12px] px-4 py-2 rounded-lg"
                  style={{ color: C.textMuted }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function BackLink() {
  return (
    <Link
      to="/departments"
      className="inline-flex items-center gap-2 text-[12px] font-semibold transition-colors hover:opacity-70"
      style={{ color: C.navySoft }}
    >
      <ArrowLeft className="size-3.5" />
      Back to department directory
    </Link>
  )
}

function BandHeader({
  icon: Icon, eyebrow, title, count, tone = 'navy',
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  eyebrow: string
  title: string
  count?: number
  tone?: 'navy' | 'clay'
}) {
  const accent = tone === 'clay' ? ACCENT_CLAY : ACCENT_NAVY
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <p className="text-[9px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: C.gold }}>
          {eyebrow}
        </p>
        <div className="flex items-center gap-2">
          <Icon className="size-4" style={{ color: accent.color }} />
          <h2 className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.2, color: C.navyDark }}>
            {title}
          </h2>
          {count != null && (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ color: accent.color, backgroundColor: accent.bg }}
            >
              {count}
            </span>
          )}
        </div>
      </div>
      <span className="h-px flex-1 mb-1.5 max-w-[40%]" style={{ backgroundColor: C.border }} />
    </div>
  )
}

type Action = null | 'reassign' | 'promote' | 'vacate'

function ManageHeadPanel({
  deptId, deptCode, currentHeadName,
}: {
  deptId: number
  deptCode: string
  currentHeadName: string | null
}) {
  const [action, setAction] = useState<Action>(null)
  const [pickedId, setPickedId] = useState<number | null>(null)
  const { data: heads = [] } = useFacultyDepartmentHeads()
  const { data: facultyProfs = [] } = useFacultyProfessors()
  const reassign = useReassignHead()
  const vacate   = useVacateHead()
  const promote  = usePromoteHead()

  const busy = reassign.isPending || vacate.isPending || promote.isPending

  const reset = () => { setAction(null); setPickedId(null) }

  const apply = async () => {
    try {
      if (action === 'reassign' && pickedId != null) {
        await reassign.mutateAsync([deptId, pickedId])
      } else if (action === 'promote' && pickedId != null) {
        await promote.mutateAsync([deptId, pickedId])
      } else if (action === 'vacate') {
        await vacate.mutateAsync([deptId])
      }
      reset()
    } catch {
      // surface via toast in the future; for now keep the panel open
    }
  }

  return (
    <div
      className="rounded-2xl p-5 mb-10"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.06)' }}
    >
      <div className="flex items-center gap-2 mb-3">
        <UserCog className="size-3.5" style={{ color: C.gold }} />
        <h3 className="text-[10px] tracking-[0.28em] uppercase font-semibold" style={{ color: C.gold }}>
          Manage department head
        </h3>
      </div>

      <p className="text-[12px] mb-4" style={{ color: C.textMuted }}>
        Current head: <strong style={{ color: C.textBody }}>{currentHeadName ?? 'Vacant'}</strong>
      </p>

      {action == null ? (
        <div className="flex flex-wrap gap-2">
          <ActionButton icon={ArrowRightLeft} label="Reassign existing HoD" onClick={() => setAction('reassign')} />
          <ActionButton icon={UserCog} label="Promote a professor"      onClick={() => setAction('promote')} />
          <ActionButton icon={UserMinus} label="Vacate" onClick={() => setAction('vacate')} tone="clay" />
        </div>
      ) : action === 'vacate' ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[13px]" style={{ color: C.textBody }}>
            Clear the head of <strong>{deptCode}</strong>? You can reassign later.
          </p>
          <button
            disabled={busy}
            onClick={apply}
            className="inline-flex items-center gap-1 text-[12px] font-semibold px-3 py-1.5 rounded-lg"
            style={{ backgroundColor: ACCENT_CLAY.color, color: '#fff' }}
          >
            <Check className="size-3.5" /> Confirm vacate
          </button>
          <button onClick={reset} className="inline-flex items-center gap-1 text-[12px] px-3 py-1.5 rounded-lg" style={{ color: C.textMuted }}>
            <XIcon className="size-3.5" /> Cancel
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={pickedId ?? ''}
            onChange={(e) => setPickedId(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg px-3 py-2 text-sm outline-none"
            style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}`, color: C.textBody, minWidth: 260 }}
          >
            <option value="">
              {action === 'reassign' ? 'Pick an existing HoD…' : 'Pick a professor in your faculty…'}
            </option>
            {action === 'reassign'
              ? heads.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}{h.department ? ` — currently ${h.department}` : ' — unassigned'}
                  </option>
                ))
              : facultyProfs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title ? `${p.title} ` : ''}{p.name}
                    {p.department === deptCode ? '' : ` — currently ${p.department}, will move here`}
                  </option>
                ))}
          </select>
          <button
            disabled={busy || pickedId == null}
            onClick={apply}
            className="inline-flex items-center gap-1 text-[12px] font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
            style={{ backgroundColor: C.navyDark, color: '#fff' }}
          >
            <Check className="size-3.5" /> Apply
          </button>
          <button onClick={reset} className="inline-flex items-center gap-1 text-[12px] px-3 py-1.5 rounded-lg" style={{ color: C.textMuted }}>
            <XIcon className="size-3.5" /> Cancel
          </button>
        </div>
      )}
    </div>
  )
}

function ActionButton({
  icon: Icon, label, onClick, tone = 'navy',
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  label: string
  onClick: () => void
  tone?: 'navy' | 'clay'
}) {
  const color = tone === 'clay' ? ACCENT_CLAY.color : ACCENT_NAVY.color
  const bg    = tone === 'clay' ? ACCENT_CLAY.bg    : ACCENT_NAVY.bg
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-lg transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: bg, color }}
    >
      <Icon className="size-3.5" /> {label}
    </button>
  )
}
