import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, User, Award, BookOpen, TrendingUp } from 'lucide-react'
import { useStudentAcademic } from '@/hooks/queries/use-professor-queries'
import type { Grade } from '@/types'

const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const GPA_BANDS: { min: number; label: string; color: string }[] = [
  { min: 3.7, label: 'Excellent', color: '#2d5a4e' },
  { min: 3.3, label: 'Very Good', color: '#4d6b80' },
  { min: 3.0, label: 'Good', color: '#6b7280' },
  { min: 2.0, label: 'Satisfactory', color: '#a16207' },
  { min: 0, label: 'At Risk', color: '#991b1b' },
]

function gpaBand(gpa: number) {
  return GPA_BANDS.find((b) => gpa >= b.min) ?? GPA_BANDS[GPA_BANDS.length - 1]!
}

function gradeColor(grade: Grade | null): string {
  if (!grade) return TEXT_MUTED
  if (grade.startsWith('A')) return '#2d5a4e'
  if (grade.startsWith('B')) return '#4d6b80'
  if (grade.startsWith('C')) return '#a16207'
  if (grade.startsWith('D')) return '#b45309'
  if (grade === 'F') return '#991b1b'
  return TEXT_BODY
}

export default function StudentAcademicPage() {
  const { studentId } = useParams<{ studentId: string }>()
  const idNum = Number(studentId)
  const { data, isLoading, isError } = useStudentAcademic(idNum, Number.isFinite(idNum))

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <Link
        to="/professor/courses"
        className="inline-flex items-center gap-2 text-xs tracking-wide uppercase font-semibold mb-6"
        style={{ color: IUL_ACCENT_DARK }}
      >
        <ArrowLeft className="size-3.5" /> Back to Courses
      </Link>

      {isLoading ? (
        <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading student record…</p>
      ) : isError || !data ? (
        <div
          className="py-16 text-center rounded-sm"
          style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}
        >
          <User className="size-8 mx-auto mb-3" style={{ color: IUL_ACCENT_DARK }} />
          <p className="text-sm" style={{ color: TEXT_BODY }}>
            Couldn't load this student's academic record.
          </p>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="mb-8">
            <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
              Student Transcript
            </p>
            <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
              {data.first_name}{' '}
              <span className="italic" style={{ color: IUL_ACCENT_DARK }}>
                {data.last_name}
              </span>
            </h1>
            <p className="text-sm" style={{ color: TEXT_BODY }}>
              Student Number: <span className="font-semibold" style={{ color: IUL_NAVY_DARK }}>{data.student_number}</span>
            </p>
          </div>

          {/* Stat tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <GPATile gpa={data.gpa} />
            <StatTile
              icon={<Award className="size-5" style={{ color: IUL_ACCENT_DARK }} />}
              label="Credits Earned"
              value={String(data.total_credits_earned)}
              sub={`of ${data.total_credits_attempted} attempted`}
            />
            <StatTile
              icon={<BookOpen className="size-5" style={{ color: IUL_ACCENT_DARK }} />}
              label="Completed Courses"
              value={String(data.completed_courses.length)}
              sub="in transcript"
            />
          </div>

          {/* Completed courses */}
          <div
            className="rounded-sm overflow-hidden"
            style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
          >
            <div
              className="px-6 py-4"
              style={{ backgroundColor: BG_CREAM, borderBottom: `1px solid ${IUL_SAND}` }}
            >
              <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
                Academic History
              </p>
              <h2 className="font-serif text-lg" style={{ color: IUL_NAVY_DARK }}>
                Completed Courses
              </h2>
            </div>

            {data.completed_courses.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm" style={{ color: TEXT_MUTED }}>
                  No completed courses on record yet.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
                        <Th>Course Code</Th>
                        <Th>Course Name</Th>
                        <Th>Semester</Th>
                        <Th className="text-center">Credits</Th>
                        <Th className="text-right pr-6">Grade</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.completed_courses.map((c, i) => (
                        <tr
                          key={`${c.course_code}-${c.semester}-${i}`}
                          style={{ borderBottom: `1px solid ${BORDER}` }}
                        >
                          <td className="px-6 py-3 font-semibold" style={{ color: IUL_NAVY_DARK }}>
                            {c.course_code}
                          </td>
                          <td className="px-6 py-3" style={{ color: TEXT_BODY }}>
                            {c.course_name}
                          </td>
                          <td className="px-6 py-3 text-xs" style={{ color: TEXT_MUTED }}>
                            {c.semester}
                          </td>
                          <td className="px-6 py-3 text-center" style={{ color: TEXT_BODY }}>
                            {c.credits}
                          </td>
                          <td className="px-6 py-3 text-right pr-6">
                            <span
                              className="inline-block px-3 py-1 rounded-sm text-xs font-bold"
                              style={{
                                backgroundColor: 'rgba(219,208,190,0.3)',
                                color: gradeColor(c.grade),
                                border: `1px solid ${IUL_SAND}`,
                                minWidth: 40,
                              }}
                            >
                              {c.grade ?? '—'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile */}
                <ul className="md:hidden divide-y" style={{ borderColor: BORDER }}>
                  {data.completed_courses.map((c, i) => (
                    <li key={`${c.course_code}-${c.semester}-${i}`} className="p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="min-w-0">
                          <p className="font-semibold" style={{ color: IUL_NAVY_DARK }}>
                            {c.course_code}
                          </p>
                          <p className="text-sm" style={{ color: TEXT_BODY }}>
                            {c.course_name}
                          </p>
                        </div>
                        <span
                          className="inline-block px-3 py-1 rounded-sm text-xs font-bold shrink-0"
                          style={{
                            backgroundColor: 'rgba(219,208,190,0.3)',
                            color: gradeColor(c.grade),
                            border: `1px solid ${IUL_SAND}`,
                          }}
                        >
                          {c.grade ?? '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs" style={{ color: TEXT_MUTED }}>
                        <span>{c.semester}</span>
                        <span>{c.credits} credits</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`text-left px-6 py-3 text-[10px] tracking-[0.2em] uppercase font-semibold ${className}`}
      style={{ color: IUL_ACCENT_DARK }}
    >
      {children}
    </th>
  )
}

function StatTile({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub?: string
}) {
  return (
    <div
      className="rounded-sm p-5 flex items-center gap-4"
      style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
    >
      <div
        className="size-11 rounded-full flex items-center justify-center shrink-0"
        style={{ backgroundColor: 'rgba(219,208,190,0.3)', border: `1px solid ${IUL_SAND}` }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>
          {label}
        </p>
        <p className="font-serif text-2xl mt-0.5" style={{ color: IUL_NAVY_DARK }}>
          {value}
        </p>
        {sub && <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>{sub}</p>}
      </div>
    </div>
  )
}

function GPATile({ gpa }: { gpa: number }) {
  const band = gpaBand(gpa)
  return (
    <div
      className="rounded-sm p-5 flex items-center gap-4"
      style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
    >
      <div
        className="size-11 rounded-full flex items-center justify-center shrink-0"
        style={{ backgroundColor: 'rgba(219,208,190,0.3)', border: `1px solid ${IUL_SAND}` }}
      >
        <TrendingUp className="size-5" style={{ color: IUL_ACCENT_DARK }} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>
          Cumulative GPA
        </p>
        <div className="flex items-baseline gap-2 mt-0.5">
          <p className="font-serif text-2xl" style={{ color: IUL_NAVY_DARK }}>
            {gpa.toFixed(2)}
          </p>
          <p className="text-xs" style={{ color: TEXT_MUTED }}>/ 4.00</p>
        </div>
        <p className="text-[10px] tracking-[0.2em] uppercase font-semibold mt-0.5" style={{ color: band.color }}>
          {band.label}
        </p>
      </div>
    </div>
  )
}
