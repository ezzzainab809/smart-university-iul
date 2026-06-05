import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDepartmentCourses } from '@/hooks/queries/use_hod_queries'
import {
  Search, X, BookOpen, CheckCircle, Users as UsersIcon, ChevronRight,
} from 'lucide-react'
import type { HodDepartmentCourse } from '@/types'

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

type SortKey = 'code' | 'enrol_desc' | 'pass_asc' | 'pass_desc'
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'code',      label: 'Code (A → Z)' },
  { value: 'enrol_desc',label: 'Current enrolment · high first' },
  { value: 'pass_asc',  label: 'Pass rate · low first' },
  { value: 'pass_desc', label: 'Pass rate · high first' },
]

function passAccent(rate: number | null): Accent | null {
  if (rate == null) return null
  if (rate >= 80)   return ACCENT_SAGE
  if (rate >= 60)   return ACCENT_GOLD
  return ACCENT_CLAY
}

export default function HodCoursesPage() {
  const { data: courses = [], isLoading } = useDepartmentCourses()
  const [query, setQuery] = useState('')
  const [sort, setSort]   = useState<SortKey>('code')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    let r = courses.filter((c) => {
      if (!q) return true
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.instructor ?? '').toLowerCase().includes(q)
      )
    })
    r = [...r].sort((a, b) => {
      switch (sort) {
        case 'enrol_desc': return b.current_enrollment - a.current_enrollment
        case 'pass_asc':   return (a.pass_rate ?? 999) - (b.pass_rate ?? 999)
        case 'pass_desc':  return (b.pass_rate ?? -1)  - (a.pass_rate ?? -1)
        default:           return a.code.localeCompare(b.code)
      }
    })
    return r
  }, [courses, query, sort])

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Hero */}
        <header className="mb-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="h-px w-12" style={{ backgroundColor: C.gold }} />
            <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
              Course Catalog
            </p>
          </div>
          <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem, 4.5vw, 2.75rem)', lineHeight: 1.05, color: C.navyDark }}>
            Your courses
          </h1>
          <p className="text-sm" style={{ color: C.textMuted }}>
            {isLoading ? 'Loading…' : `${courses.length} course${courses.length === 1 ? '' : 's'} offered by your department`}
          </p>
        </header>

        {/* Controls */}
        <section className="mb-8 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by code, name, or instructor…"
              className="w-full rounded-xl pl-10 pr-9 py-2.5 text-sm outline-none"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}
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
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-xl px-3 py-2.5 text-sm outline-none cursor-pointer"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, color: C.textBody }}
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </section>

        {/* List */}
        {isLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-2xl h-[110px] animate-pulse"
                style={{ backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}` }}
          >
            <BookOpen className="size-8 mx-auto mb-3" style={{ color: C.textMuted, opacity: 0.5 }} />
            <p className="text-sm" style={{ color: C.textMuted }}>
              {query ? `No courses match "${query}".` : 'No courses in your department yet.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((c) => <CourseRow key={c.id} c={c} />)}
          </div>
        )}
      </div>
    </div>
  )
}

function CourseRow({ c }: { c: HodDepartmentCourse }) {
  const passA = passAccent(c.pass_rate)

  return (
    <Link
      to={`/courses/${c.id}`}
      className="group block rounded-2xl p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="flex items-center gap-4">
        <div
          className="size-12 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: ACCENT_NAVY.bg, color: ACCENT_NAVY.color }}
        >
          <BookOpen className="size-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="font-serif" style={{ fontSize: '1.0625rem', lineHeight: 1.2, color: C.navyDark }}>
              {c.code}
            </h3>
            <span className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
              {c.credits} cr
            </span>
          </div>
          <p className="text-[13px] mt-0.5 truncate" style={{ color: C.textBody }}>
            {c.name}
          </p>
          <p className="text-[11px] mt-1 truncate" style={{ color: C.textMuted }}>
            {c.instructor ?? <span style={{ fontStyle: 'italic' }}>No instructor assigned</span>}
          </p>
        </div>

        <div className="hidden md:flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: C.goldDark }}>
              Enrolled
            </p>
            <p className="font-serif flex items-center gap-1 justify-end" style={{ fontSize: '1.125rem', lineHeight: 1.1, color: C.navyDark }}>
              <UsersIcon className="size-4" style={{ color: ACCENT_NAVY.color }} />
              {c.current_enrollment}
            </p>
          </div>

          <span className="h-10 w-px" style={{ backgroundColor: C.borderSoft }} />

          {passA ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ backgroundColor: passA.bg, color: passA.color }}
            >
              <CheckCircle className="size-4" />
              <div>
                <p className="text-[9px] tracking-[0.22em] uppercase font-semibold leading-none">Pass rate</p>
                <p className="font-serif" style={{ fontSize: '1.125rem', lineHeight: 1.1 }}>
                  {c.pass_rate!.toFixed(0)}%
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
              style={{ backgroundColor: C.bgCardSoft, color: C.textMuted, border: `1px dashed ${C.border}` }}
            >
              <p className="text-[11px] leading-tight">No grades<br/>yet</p>
            </div>
          )}

          <ChevronRight className="size-4 transition-transform group-hover:translate-x-1" style={{ color: C.textMuted }} />
        </div>
      </div>
    </Link>
  )
}
