import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDepartmentProfessors, useHodAnalytics } from '@/hooks/queries/use_hod_queries'
import { Search, Mail, Users as UsersIcon, Award, GraduationCap, X, ChevronRight } from 'lucide-react'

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

interface Row {
  id: number
  name: string
  initials: string
  title: string
  specialization: string | null
  email: string | null
  avg_gpa: number | null
  grade_count: number
}

type SortKey = 'name' | 'gpa_desc' | 'gpa_asc' | 'grades'

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'name',     label: 'Name (A → Z)' },
  { value: 'gpa_desc', label: 'Avg GPA · high to low' },
  { value: 'gpa_asc',  label: 'Avg GPA · low to high' },
  { value: 'grades',   label: 'Grades assigned' },
]

export default function HodProfessorsPage() {
  const { data: profs = [], isLoading } = useDepartmentProfessors()
  const { data: analytics } = useHodAnalytics()
  const [query, setQuery] = useState('')
  const [sort, setSort]   = useState<SortKey>('name')

  const rows: Row[] = useMemo(() => {
    const gpaMap = new Map(
      (analytics?.gpa_per_professor ?? []).map((p) => [p.professor_id, { gpa: p.avg_gpa, count: p.count }]),
    )
    const all: Row[] = profs.map((p) => {
      const stats = gpaMap.get(p.id)
      const first = p.first_name ?? ''
      const last  = p.last_name ?? ''
      return {
        id: p.id,
        name: `${first} ${last}`.trim() || 'Unknown',
        initials: `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase() || '—',
        title: p.title?.trim() || 'Professor',
        specialization: p.specialization,
        email: p.email,
        avg_gpa: stats?.gpa ?? null,
        grade_count: stats?.count ?? 0,
      }
    })
    const q = query.trim().toLowerCase()
    const filtered = q
      ? all.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            (r.specialization ?? '').toLowerCase().includes(q) ||
            (r.email ?? '').toLowerCase().includes(q),
        )
      : all
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case 'gpa_desc': return (b.avg_gpa ?? -1) - (a.avg_gpa ?? -1)
        case 'gpa_asc':  return (a.avg_gpa ?? 99) - (b.avg_gpa ?? 99)
        case 'grades':   return b.grade_count - a.grade_count
        default:         return a.name.localeCompare(b.name)
      }
    })
  }, [profs, analytics, query, sort])

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* ─── Hero ──────────────────────────────────────────────────── */}
        <header className="mb-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Faculty Directory
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Your professors
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : `${profs.length} professor${profs.length === 1 ? '' : 's'} in your department`}
          </p>
        </header>

        {/* ─── Controls ──────────────────────────────────────────────── */}
        <section className="mb-8 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, specialization, or email…"
              className="w-full rounded-xl pl-10 pr-9 py-2.5 text-sm outline-none transition-colors focus:border-gold"
              style={{
                backgroundColor: C.bgCard,
                border: `1px solid ${C.border}`,
                color: C.textBody,
              }}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-50"
                title="Clear"
              >
                <X className="size-3.5" style={{ color: C.textMuted }} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
              Sort
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-xl px-3 py-2.5 text-sm outline-none transition-colors cursor-pointer"
              style={{
                backgroundColor: C.bgCard,
                border: `1px solid ${C.border}`,
                color: C.textBody,
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </section>

        {/* ─── List ──────────────────────────────────────────────────── */}
        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl h-[110px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }}
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div
            className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <UsersIcon className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {query ? `No professors match "${query}".` : 'No professors in your department yet.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((r) => (
              <ProfessorRow key={r.id} row={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Row ──────────────────────────────────────────────────────────────────────

function ProfessorRow({ row }: { row: Row }) {
  const gpaAccent: Accent | null =
    row.avg_gpa == null     ? null
    : row.avg_gpa >= 3.3    ? ACCENT_SAGE
    : row.avg_gpa >= 2.0    ? ACCENT_GOLD
    :                         ACCENT_CLAY

  return (
    <Link
      to={`/professors/${row.id}`}
      className="group block rounded-2xl p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg"
      style={{
        backgroundColor: C.bgCard,
        border: `1px solid ${C.border}`,
        boxShadow: '0 1px 2px rgba(31,42,56,0.04)',
      }}
    >
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div
          className="size-12 rounded-xl flex items-center justify-center flex-shrink-0 text-white text-sm font-semibold"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
        >
          {row.initials}
        </div>

        {/* Identity block */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="font-serif truncate" style={{ fontSize: '1.0625rem', lineHeight: 1.2, color: C.navyDark }}>
              {row.title.startsWith('Dr.') || row.title.startsWith('Prof.') ? row.title : `Dr. ${row.name}`}
            </h3>
            {!row.title.startsWith('Dr.') && !row.title.startsWith('Prof.') && (
              <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
                {row.title}
              </span>
            )}
          </div>
          <p className="text-[12px] mt-1 truncate" style={{ color: C.textBody }}>
            {row.specialization || <span style={{ color: C.textMuted, fontStyle: 'italic' }}>No specialization listed</span>}
          </p>
          {row.email && (
            <p className="text-[11px] mt-1.5 flex items-center gap-1.5 truncate" style={{ color: C.textMuted }}>
              <Mail className="size-3 flex-shrink-0" />
              <a href={`mailto:${row.email}`} className="hover:underline truncate">{row.email}</a>
            </p>
          )}
        </div>

        {/* Stats column */}
        <div className="hidden md:flex items-center gap-3 flex-shrink-0">
          {/* Grades count chip */}
          <div className="text-right">
            <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
              Grades
            </p>
            <p className="font-serif" style={{ fontSize: '1.25rem', lineHeight: 1.1, color: C.navyDark }}>
              {row.grade_count}
            </p>
          </div>

          <span className="h-10 w-px" style={{ backgroundColor: C.borderSoft }} />

          {/* GPA pill */}
          {gpaAccent ? (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ backgroundColor: gpaAccent.bg, color: gpaAccent.color }}
            >
              <Award className="size-4" />
              <div>
                <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none">
                  Avg GPA
                </p>
                <p className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.1 }}>
                  {row.avg_gpa!.toFixed(2)}
                </p>
              </div>
            </div>
          ) : (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ backgroundColor: C.bgCardSoft, color: C.textMuted, border: `1px dashed ${C.border}` }}
            >
              <GraduationCap className="size-4" />
              <p className="text-[11px] leading-tight">No grades<br/>yet</p>
            </div>
          )}
          <ChevronRight
            className="size-4 hidden md:block flex-shrink-0 transition-transform group-hover:translate-x-1"
            style={{ color: C.textMuted }}
          />
        </div>
      </div>
    </Link>
  )
}

