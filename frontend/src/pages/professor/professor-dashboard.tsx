import { Link } from 'react-router-dom'
import { BookOpen, Calendar, ChevronRight, Building2, Phone, Mail, Sparkles } from 'lucide-react'
import { useProfessorProfile, useProfessorCourses, useProfessorSchedule } from '@/hooks/queries/use-professor-queries'
import type { SemesterType, DayOfWeek } from '@/types'

const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const CURRENT_SEMESTER: SemesterType = 'Spring'

const DAY_ORDER: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function ProfessorDashboard() {
  const { data: profile, isLoading: profileLoading } = useProfessorProfile()
  const { data: courses = [], isLoading: coursesLoading } = useProfessorCourses(CURRENT_SEMESTER)
  const { data: schedule = [], isLoading: scheduleLoading } = useProfessorSchedule(CURRENT_SEMESTER)

  const weeklyClasses = schedule.length

  const today = DAY_ORDER[(new Date().getDay() + 6) % 7]
  const todayClasses = schedule
    .filter((s) => s.day_of_week === today)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-10">
        <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: IUL_ACCENT_DARK }}>
          {CURRENT_SEMESTER} Semester
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL_NAVY_DARK }}>
          Welcome back,{' '}
          <span className="italic" style={{ color: IUL_ACCENT_DARK }}>
            {profileLoading ? '…' : profile ? `Dr. ${profile.last_name}` : 'Professor'}
          </span>
        </h1>
        <p style={{ color: TEXT_BODY }}>
          {profileLoading
            ? 'Loading your profile…'
            : profile
              ? `${profile.title} · ${profile.department.name}`
              : ''}
        </p>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <StatTile
          icon={<BookOpen className="size-5" style={{ color: IUL_ACCENT_DARK }} />}
          label="Courses This Semester"
          value={coursesLoading ? '—' : String(courses.length)}
        />
        <StatTile
          icon={<Calendar className="size-5" style={{ color: IUL_ACCENT_DARK }} />}
          label="Weekly Classes"
          value={scheduleLoading ? '—' : String(weeklyClasses)}
        />
        <StatTile
          icon={<Sparkles className="size-5" style={{ color: IUL_ACCENT_DARK }} />}
          label="Specialization"
          value={profileLoading ? '—' : profile?.specialization ?? '—'}
        />
      </div>

      {/* Two columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's classes */}
        <div
          className="lg:col-span-2 rounded-sm p-6"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
                Today · {today}
              </p>
              <h2 className="font-serif text-xl" style={{ color: IUL_NAVY_DARK }}>
                Your Classes
              </h2>
            </div>
            <Link
              to="/professor/schedule"
              className="flex items-center gap-1 text-xs tracking-wide uppercase font-semibold"
              style={{ color: IUL_ACCENT_DARK }}
            >
              Full Schedule <ChevronRight className="size-3.5" />
            </Link>
          </div>

          {scheduleLoading ? (
            <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading schedule…</p>
          ) : todayClasses.length === 0 ? (
            <div
              className="py-10 text-center rounded-sm"
              style={{ backgroundColor: BG_CREAM, border: `1px dashed ${IUL_SAND}` }}
            >
              <p className="text-sm" style={{ color: TEXT_BODY }}>
                No classes scheduled for today. Enjoy your day off.
              </p>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: BORDER }}>
              {todayClasses.map((entry, i) => (
                <li key={`${entry.day_of_week}-${entry.start_time}-${i}`} className="py-4 flex items-center gap-4">
                  <div
                    className="flex flex-col items-center justify-center rounded-sm px-3 py-2 shrink-0"
                    style={{ backgroundColor: BG_CREAM, border: `1px solid ${IUL_SAND}`, minWidth: 82 }}
                  >
                    <span className="font-serif text-sm" style={{ color: IUL_NAVY_DARK }}>
                      {formatTime(entry.start_time)}
                    </span>
                    <span className="text-[10px] tracking-[0.2em] uppercase" style={{ color: IUL_ACCENT_DARK }}>
                      {formatTime(entry.end_time)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate" style={{ color: IUL_NAVY_DARK }}>
                      {entry.course_name}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>
                      {entry.course_code} · {entry.building ?? 'TBD'} {entry.room ? `, Room ${entry.room}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Profile card */}
        <div
          className="rounded-sm p-6"
          style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}`, boxShadow: '0 4px 24px -8px rgba(47,61,77,0.06)' }}
        >
          <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
            Profile
          </p>
          <h2 className="font-serif text-xl mb-5" style={{ color: IUL_NAVY_DARK }}>
            At a Glance
          </h2>

          {profileLoading ? (
            <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading…</p>
          ) : profile ? (
            <dl className="space-y-4 text-sm">
              <InfoRow icon={<Building2 className="size-4" />} label="Department" value={profile.department.name} />
              <InfoRow icon={<Building2 className="size-4" />} label="Office" value={profile.office_location ?? '—'} />
              <InfoRow icon={<Mail className="size-4" />} label="Email" value={profile.email} />
              <InfoRow icon={<Phone className="size-4" />} label="Employee ID" value={profile.employee_id} />
            </dl>
          ) : null}
        </div>
      </div>

      {/* Courses this semester */}
      <div className="mt-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
              {CURRENT_SEMESTER} Semester
            </p>
            <h2 className="font-serif text-xl" style={{ color: IUL_NAVY_DARK }}>
              Courses You're Teaching
            </h2>
          </div>
          <Link
            to="/professor/courses"
            className="flex items-center gap-1 text-xs tracking-wide uppercase font-semibold"
            style={{ color: IUL_ACCENT_DARK }}
          >
            View All <ChevronRight className="size-3.5" />
          </Link>
        </div>

        {coursesLoading ? (
          <p className="text-sm" style={{ color: TEXT_MUTED }}>Loading courses…</p>
        ) : courses.length === 0 ? (
          <div
            className="py-10 text-center rounded-sm"
            style={{ backgroundColor: '#ffffff', border: `1px dashed ${BORDER}` }}
          >
            <p className="text-sm" style={{ color: TEXT_BODY }}>
              No courses assigned for this semester yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((c) => (
              <Link
                key={c.id}
                to={`/professor/courses/${c.id}/students?semester=${encodeURIComponent(c.offered_seasons[0] ?? '')}`}
                className="rounded-sm p-5 block transition-colors hover:bg-slate-50"
                style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}` }}
              >
                <p className="text-[11px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: IUL_ACCENT_DARK }}>
                  {c.code}
                </p>
                <p className="font-serif text-base mb-3" style={{ color: IUL_NAVY_DARK }}>
                  {c.name}
                </p>
                <div className="flex items-center justify-between text-xs" style={{ color: TEXT_MUTED }}>
                  <span>{c.credits} credits</span>
                  <span
                    className="text-[10px] tracking-[0.2em] uppercase font-semibold px-2 py-0.5 rounded-sm"
                    style={{ backgroundColor: 'rgba(219,208,190,0.3)', color: IUL_NAVY_DARK }}
                  >
                    {c.offered_seasons.join(' / ')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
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
        <p className="font-serif text-xl mt-1 truncate" style={{ color: IUL_NAVY_DARK }}>
          {value}
        </p>
      </div>
    </div>
  )
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0" style={{ color: IUL_ACCENT_DARK }}>{icon}</div>
      <div className="min-w-0 flex-1">
        <dt className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: TEXT_MUTED }}>
          {label}
        </dt>
        <dd className="mt-0.5 truncate" style={{ color: IUL_NAVY_DARK }}>
          {value}
        </dd>
      </div>
    </div>
  )
}

function formatTime(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t
}
