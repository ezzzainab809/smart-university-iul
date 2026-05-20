import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, X, Pencil, Users, Mail, Search, User } from 'lucide-react'
import {
  useCourseStudents,
  useProfessorCourses,
  useUpdateGrade,
} from '@/hooks/queries/use-professor-queries'
import type { Grade, SemesterType } from '@/types'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const GRADE_OPTIONS: Grade[] = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F', 'I', 'W']
const VALID_SEMESTERS: SemesterType[] = ['Fall', 'Spring', 'Summer', 'Winter']

function toSemester(v: string | null): SemesterType {
  return v && (VALID_SEMESTERS as string[]).includes(v) ? (v as SemesterType) : 'Spring'
}

export default function CourseStudentsPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const [searchParams] = useSearchParams()
  const semester = toSemester(searchParams.get('semester'))
  const courseIdNum = Number(courseId)

  const { data: students = [], isLoading } = useCourseStudents(courseIdNum, semester, Number.isFinite(courseIdNum))
  const { data: courses = [] } = useProfessorCourses()
  const course = courses.find((c) => c.id === courseIdNum)

  const [search, setSearch] = useState('')
  const filtered = students.filter((s) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      s.first_name.toLowerCase().includes(q) ||
      s.last_name.toLowerCase().includes(q) ||
      s.student_number.includes(q) ||
      s.email.toLowerCase().includes(q)
    )
  })

  const gradedCount = students.filter((s) => s.grade !== null).length

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <Link
        to="/professor/courses"
        className="inline-flex items-center gap-2 text-xs tracking-wide uppercase font-semibold mb-6"
        style={{ color: IUL_ACCENT_DARK }}
      >
        <ArrowLeft className="size-3.5" /> Back to Courses
      </Link>

      {/* Course header */}
      <div className="mb-8">
        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
          {course?.code ?? `Course #${courseIdNum}`} · {semester}
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
          {course?.name ?? 'Course Roster'}
        </h1>
        <div className="flex flex-wrap gap-6 text-sm" style={{ color: TEXT_BODY }}>
          <span className="flex items-center gap-2">
            <Users className="size-4" style={{ color: IUL_ACCENT_DARK }} />
            {students.length} enrolled
          </span>
          <span className="flex items-center gap-2">
            <Check className="size-4" style={{ color: IUL_ACCENT_DARK }} />
            {gradedCount} graded · {students.length - gradedCount} pending
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div
          className="flex items-center gap-3 px-4 py-2.5 rounded-sm max-w-md"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}` }}
        >
          <Search className="size-4" style={{ color: TEXT_MUTED }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or email"
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: IUL_NAVY_DARK }}
          />
        </div>
      </div>

      {/* Roster */}
      {isLoading ? (
        <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading students…</p>
      ) : filtered.length === 0 ? (
        <div
          className="py-16 text-center rounded-sm"
          style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}
        >
          <Users className="size-8 mx-auto mb-3" style={{ color: IUL_ACCENT_DARK }} />
          <p className="text-sm" style={{ color: TEXT_BODY }}>
            {students.length === 0 ? 'No students enrolled in this course yet.' : 'No students match your search.'}
          </p>
        </div>
      ) : (
        <div
          className="rounded-sm overflow-hidden"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
        >
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ backgroundColor: BG_CREAM, borderBottom: `1px solid ${IUL_SAND}` }}>
                  <Th>Student ID</Th>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Grade</Th>
                  <Th className="text-right pr-6">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <StudentRow key={s.enrollment_id} student={s} />
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y" style={{ borderColor: BORDER }}>
            {filtered.map((s) => (
              <MobileStudentRow key={s.enrollment_id} student={s} />
            ))}
          </div>
        </div>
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

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    enrolled: { bg: 'rgba(109,143,163,0.15)', color: IUL_NAVY },
    in_progress: { bg: 'rgba(109,143,163,0.15)', color: IUL_NAVY },
    completed: { bg: 'rgba(147,172,170,0.2)', color: '#2d5a4e' },
    withdrawn: { bg: 'rgba(229,231,235,0.8)', color: TEXT_MUTED },
    failed: { bg: 'rgba(239,68,68,0.1)', color: '#991b1b' },
  }
  const s = styles[status] ?? { bg: 'rgba(109,143,163,0.15)', color: IUL_NAVY }
  return (
    <span
      className="inline-block px-2 py-1 text-[10px] tracking-[0.2em] uppercase font-semibold rounded-sm"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      {status.replace('_', ' ')}
    </span>
  )
}

function StudentRow({ student }: { student: import('@/types').CourseStudent }) {
  return (
    <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
      <td className="px-6 py-4" style={{ color: TEXT_BODY }}>
        {student.student_number}
      </td>
      <td className="px-6 py-4">
        <p className="font-semibold" style={{ color: IUL_NAVY_DARK }}>
          {student.first_name} {student.last_name}
        </p>
      </td>
      <td className="px-6 py-4">
        <a
          href={`mailto:${student.email}`}
          className="inline-flex items-center gap-1.5 text-xs"
          style={{ color: IUL_ACCENT_DARK }}
        >
          <Mail className="size-3" /> {student.email}
        </a>
      </td>
      <td className="px-6 py-4">
        <StatusBadge status={student.status} />
      </td>
      <td className="px-6 py-4 text-right">
        <GradeEditor enrollmentId={student.enrollment_id} currentGrade={student.grade} />
      </td>
      <td className="px-6 py-4 text-right pr-6">
        <Link
          to={`/professor/students/${student.student_id}/academic`}
          className="inline-flex items-center gap-1.5 text-xs tracking-wide uppercase font-semibold"
          style={{ color: IUL_ACCENT_DARK }}
        >
          <User className="size-3.5" /> Transcript
        </Link>
      </td>
    </tr>
  )
}

function MobileStudentRow({ student }: { student: import('@/types').CourseStudent }) {
  return (
    <div className="p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <p className="font-semibold" style={{ color: IUL_NAVY_DARK }}>
            {student.first_name} {student.last_name}
          </p>
          <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>
            {student.student_number}
          </p>
        </div>
        <StatusBadge status={student.status} />
      </div>
      <a
        href={`mailto:${student.email}`}
        className="inline-flex items-center gap-1.5 text-xs mb-3"
        style={{ color: IUL_ACCENT_DARK }}
      >
        <Mail className="size-3" /> {student.email}
      </a>
      <div className="flex items-center justify-between pt-2" style={{ borderTop: `1px solid ${BORDER}` }}>
        <GradeEditor enrollmentId={student.enrollment_id} currentGrade={student.grade} />
        <Link
          to={`/professor/students/${student.student_id}/academic`}
          className="inline-flex items-center gap-1.5 text-xs tracking-wide uppercase font-semibold"
          style={{ color: IUL_ACCENT_DARK }}
        >
          <User className="size-3.5" /> Transcript
        </Link>
      </div>
    </div>
  )
}

function GradeEditor({
  enrollmentId,
  currentGrade,
}: {
  enrollmentId: number
  currentGrade: Grade | null
}) {
  const [editing, setEditing] = useState(false)
  const [selected, setSelected] = useState<Grade | ''>(currentGrade ?? '')
  const [error, setError] = useState<string | null>(null)
  const { mutate, isPending } = useUpdateGrade()

  const save = () => {
    if (!selected) {
      setError('Pick a grade')
      return
    }
    setError(null)
    mutate(
      { enrollmentId, payload: { grade: selected } },
      {
        onSuccess: () => setEditing(false),
        onError: () => setError('Failed to save'),
      },
    )
  }

  const cancel = () => {
    setSelected(currentGrade ?? '')
    setError(null)
    setEditing(false)
  }

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors hover:bg-slate-50"
        style={{
          backgroundColor: currentGrade ? 'rgba(219,208,190,0.3)' : '#ffffff',
          border: `1px solid ${currentGrade ? IUL_SAND : BORDER}`,
          color: currentGrade ? IUL_NAVY_DARK : TEXT_MUTED,
        }}
      >
        {currentGrade ?? 'Not set'}
        <Pencil className="size-3" />
      </button>
    )
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <div className="inline-flex items-center gap-1.5">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value as Grade | '')}
          disabled={isPending}
          className="px-2 py-1.5 rounded-sm text-xs font-semibold outline-none"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, color: IUL_NAVY_DARK }}
        >
          <option value="">—</option>
          {GRADE_OPTIONS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button
          onClick={save}
          disabled={isPending}
          className="size-7 flex items-center justify-center rounded-sm transition-colors disabled:opacity-50"
          style={{ backgroundColor: IUL_NAVY, color: '#ffffff' }}
          aria-label="Save grade"
        >
          <Check className="size-3.5" />
        </button>
        <button
          onClick={cancel}
          disabled={isPending}
          className="size-7 flex items-center justify-center rounded-sm transition-colors disabled:opacity-50"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, color: TEXT_BODY }}
          aria-label="Cancel"
        >
          <X className="size-3.5" />
        </button>
      </div>
      {error && <span className="text-[10px]" style={{ color: '#991b1b' }}>{error}</span>}
    </div>
  )
}
