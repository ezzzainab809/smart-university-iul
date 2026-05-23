import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronRight, CircleDot } from 'lucide-react'
import { useProfessorCourses } from '@/hooks/queries/use-professor-queries'
import type { SemesterType } from '@/types'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

type Filter = 'all' | SemesterType

export default function ProfessorCoursesPage() {
  const { data: allCourses = [], isLoading } = useProfessorCourses()
  const [filter, setFilter] = useState<Filter>('all')

  const availableSemesters = useMemo(() => {
    const set = new Set<SemesterType>()
    for (const c of allCourses) {
      for (const s of c.offered_seasons) set.add(s)
    }
    return Array.from(set)
  }, [allCourses])

  const filtered = filter === 'all' ? allCourses : allCourses.filter((c) => c.offered_seasons.includes(filter))

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
          Teaching
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
          My Courses
        </h1>
        <p style={{ color: TEXT_BODY }}>
          Every course you've been assigned. Click any to view the roster and enter grades.
        </p>
      </div>

      {/* Semester filter */}
      <div className="flex flex-wrap gap-2 mb-6">
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>
          All Semesters
        </FilterChip>
        {availableSemesters.map((s) => (
          <FilterChip key={s} active={filter === s} onClick={() => setFilter(s)}>
            {s}
          </FilterChip>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading courses…</p>
      ) : filtered.length === 0 ? (
        <div
          className="py-16 text-center rounded-sm"
          style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}
        >
          <BookOpen className="size-8 mx-auto mb-3" style={{ color: IUL_ACCENT_DARK }} />
          <p className="text-sm" style={{ color: TEXT_BODY }}>
            No courses found for this filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <Link
              key={c.id}
              to={`/professor/courses/${c.id}/students?semester=${encodeURIComponent(c.offered_seasons[0] ?? '')}`}
              className="rounded-sm p-6 block transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: '#ffffff',
                border: `1px solid ${BORDER}`,
                boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)',
              }}
            >
              <div className="flex items-start justify-between mb-4">
                <div
                  className="size-10 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(219,208,190,0.3)', border: `1px solid ${IUL_SAND}` }}
                >
                  <BookOpen className="size-5" style={{ color: IUL_ACCENT_DARK }} />
                </div>
                <span
                  className="text-[10px] tracking-[0.2em] uppercase font-semibold px-2 py-1 rounded-sm"
                  style={{ color: IUL_NAVY, backgroundColor: 'rgba(219,208,190,0.3)' }}
                >
                  {c.offered_seasons.join(' / ')}
                </span>
              </div>

              <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
                {c.code}
              </p>
              <h3 className="font-serif text-lg mb-3" style={{ color: IUL_NAVY_DARK }}>
                {c.name}
              </h3>
              {c.description && (
                <p className="text-xs mb-4 line-clamp-2" style={{ color: TEXT_MUTED }}>
                  {c.description}
                </p>
              )}

              <div className="flex items-center justify-between pt-4" style={{ borderTop: `1px solid ${BORDER}` }}>
                <div className="flex items-center gap-4 text-xs" style={{ color: TEXT_MUTED }}>
                  <span>{c.credits} credits</span>
                  <span className="flex items-center gap-1.5">
                    <CircleDot className="size-3" style={{ color: c.is_active ? '#16a34a' : TEXT_MUTED }} />
                    {c.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <ChevronRight className="size-4" style={{ color: IUL_ACCENT_DARK }} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-1.5 text-xs tracking-wide uppercase font-semibold rounded-sm transition-colors"
      style={
        active
          ? { backgroundColor: IUL_NAVY, color: '#ffffff', border: `1px solid ${IUL_NAVY}` }
          : { backgroundColor: '#ffffff', color: TEXT_BODY, border: `1px solid ${BORDER}` }
      }
    >
      {children}
    </button>
  )
}
