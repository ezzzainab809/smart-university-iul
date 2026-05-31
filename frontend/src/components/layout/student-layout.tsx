import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { NavLink, useNavigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { useProfile, useGPA, useDegreeProgress, useAnnouncements } from '@/hooks/queries/use-student-queries'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { Announcement } from '@/types'
import {
  MessageSquare, Calendar, BookOpen, TrendingUp,
  ClipboardList, LogOut, Menu, Mail,
  Hash, Building2, X, ArrowRight, Bell,
  AlertTriangle, Info, AlertCircle, Clock, CheckCircle2, Circle,
  GraduationCap, ListPlus, Wallet, UserCheck, FileText,
  KeyRound,
} from 'lucide-react'

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000
const SEEN_KEY = 'iul-seen-announcements'

function getSeenIds(): number[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
  } catch { return [] }
}

function markSeen(ids: number[]) {
  const prev = getSeenIds()
  const merged = [...new Set([...prev, ...ids])]
  localStorage.setItem(SEEN_KEY, JSON.stringify(merged))
}

function filterRecentAnnouncements(announcements: Announcement[]) {
  const cutoff = Date.now() - TWO_DAYS_MS
  // Backend already restricts to announcements visible to this user. Here we
  // just keep recent + active for the notification bell.
  return announcements
    .filter((a) => a.is_active && parseAsUtc(a.created_at) >= cutoff)
    .sort((a, b) => parseAsUtc(b.created_at) - parseAsUtc(a.created_at))
}

// Backend serializes naive UTC timestamps without a timezone marker, so a
// raw ``new Date(str)`` would interpret them as local time and skew by the
// browser's UTC offset. Append 'Z' if it's missing so the parser treats it
// as UTC.
function parseAsUtc(dateStr: string): number {
  const hasTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(dateStr)
  return new Date(hasTz ? dateStr : dateStr + 'Z').getTime()
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - parseAsUtc(dateStr)
  const mins = Math.max(0, Math.floor(diff / 60_000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const PRIORITY_CONFIG = {
  high: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-950/30', border: 'border-red-200 dark:border-red-800', label: 'High' },
  normal: { icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800', label: 'Normal' },
  low: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800', label: 'Low' },
} as const

const NAV = [
  { to: '/student/account', icon: KeyRound, label: 'Account' },

  { to: '/student/chat', icon: MessageSquare, label: 'AI Assistant' },
  { to: '/student/schedule', icon: Calendar, label: 'My Schedule' },
  { to: '/student/courses', icon: BookOpen, label: 'My Courses' },
  { to: '/student/registration', icon: ListPlus, label: 'Registration' },
  { to: '/student/progress', icon: TrendingUp, label: 'Degree Progress' },
  { to: '/student/transcript', icon: GraduationCap, label: 'Transcript' },
  { to: '/student/exams', icon: ClipboardList, label: 'Exam Schedule' },
  { to: '/student/attendance', icon: UserCheck, label: 'Attendance' },
  { to: '/student/materials', icon: FileText, label: 'Materials' },
  { to: '/student/fees', icon: Wallet, label: 'Fees & Tuition' },
]

function NotificationsPanel({ onClose, onSeenChange }: { onClose: () => void; onSeenChange: () => void }) {
  const { data: announcements = [] } = useAnnouncements()
  const { data: profile } = useProfile()
  const panelRef = useRef<HTMLDivElement>(null)
  const [seenLocal, setSeenLocal] = useState<number[]>(getSeenIds)

  const recent = useMemo(() => filterRecentAnnouncements(announcements), [announcements])
  const unseenCount = recent.filter((a) => !seenLocal.includes(a.id)).length

  const handleToggleRead = (id: number) => {
    const current = getSeenIds()
    if (current.includes(id)) {
      const updated = current.filter((x) => x !== id)
      localStorage.setItem(SEEN_KEY, JSON.stringify(updated))
    } else {
      markSeen([id])
    }
    setSeenLocal(getSeenIds())
    onSeenChange()
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  return (
    <div
      ref={panelRef}
      className="absolute top-full left-0 right-0 mt-1 bg-card text-card-foreground rounded-xl border border-border shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-blue-600 dark:text-blue-400" />
          <h3 className="text-sm font-bold text-foreground">Notifications</h3>
          {unseenCount > 0 && (
            <span className="text-[10px] font-medium text-muted-foreground">
              ({unseenCount} new)
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Announcements list */}
      <div className="max-h-96 overflow-y-auto">
        {recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 px-4">
            <Bell className="size-8 text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">No new announcements</p>
            <p className="text-xs text-muted-foreground/60 mt-0.5">Check back later</p>
          </div>
        ) : (
          recent.map((a, i) => {
            const config = PRIORITY_CONFIG[a.priority as keyof typeof PRIORITY_CONFIG] ?? PRIORITY_CONFIG.low
            const PriorityIcon = config.icon
            const isRead = seenLocal.includes(a.id)
            return (
              <div
                key={a.id}
                className={cn(
                  'px-4 py-3 border-l-4 transition-colors',
                  config.border,
                  isRead ? 'bg-card opacity-60' : config.bg,
                  i < recent.length - 1 && 'border-b border-border',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <PriorityIcon className={cn('size-4 flex-shrink-0 mt-0.5', config.color)} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground leading-tight">{a.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{a.content}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Badge
                      variant="outline"
                      className={cn('text-[9px] px-1.5 py-0', config.color)}
                    >
                      {config.label}
                    </Badge>
                    <button
                      onClick={() => handleToggleRead(a.id)}
                      title={isRead ? 'Mark as unread' : 'Mark as read'}
                      className={cn(
                        'p-1 rounded-full transition-colors',
                        isRead
                          ? 'text-green-500 hover:bg-green-100 dark:hover:bg-green-900/30'
                          : 'text-muted-foreground/40 hover:text-green-500 hover:bg-green-100 dark:hover:bg-green-900/30',
                      )}
                    >
                      {isRead
                        ? <CheckCircle2 className="size-4" />
                        : <Circle className="size-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-1.5 ml-6">
                  <Clock className="size-3 text-muted-foreground/60" />
                  <span className="text-[10px] text-muted-foreground/60">{timeAgo(a.created_at)}</span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

function StudentProfileCard({ onClose }: { onClose: () => void }) {
  const { data: profile } = useProfile()
  const { data: gpa } = useGPA()
  const { data: degree } = useDegreeProgress()
  const { user } = useAuthStore()
  const cardRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  const initials = profile
    ? `${profile.first_name[0]}${profile.last_name[0]}`
    : '?'

  const yearLabel = profile
    ? `${new Date().getFullYear() - profile.enrollment_year + 1}${['st', 'nd', 'rd'][new Date().getFullYear() - profile.enrollment_year] ?? 'th'} Year`
    : null

  return (
    <div
      ref={cardRef}
      className="absolute bottom-full left-0 right-0 mb-2 bg-card text-card-foreground rounded-xl border border-border shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-3 right-3 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors z-10"
      >
        <X className="size-4" />
      </button>

      {/* Top section: Avatar + Name */}
      <div className="flex items-center gap-3.5 px-5 pt-5 pb-4">
        <Avatar size="lg" className="size-16 ring-2 ring-border flex-shrink-0">
          <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-700 text-white text-xl font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          {profile ? (
            <>
              <h3 className="text-base font-bold text-foreground leading-tight">
                {profile.first_name} {profile.last_name}
              </h3>
              {profile.department_name && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {profile.department_name}
                </p>
              )}
              {yearLabel && (
                <Badge variant="secondary" className="mt-1.5 text-[10px] px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-0">
                  {yearLabel}
                </Badge>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <div className="h-4 w-28 bg-muted rounded animate-pulse" />
              <div className="h-3 w-20 bg-muted rounded animate-pulse" />
            </div>
          )}
        </div>
      </div>

      {profile && (
        <>
          {/* Contact Information */}
          <div className="px-5 pb-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
              Contact Information
            </p>
            <div className="space-y-1.5 text-xs">
              {user?.email && (
                <div className="flex items-center gap-2.5 text-muted-foreground">
                  <Mail className="size-3.5 flex-shrink-0 text-blue-500" />
                  <span className="text-foreground truncate">{user.email}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Hash className="size-3.5 flex-shrink-0 text-blue-500" />
                <span className="text-foreground">ID: {profile.student_number}</span>
              </div>
              {profile.department_name && (
                <div className="flex items-center gap-2.5 text-muted-foreground">
                  <Building2 className="size-3.5 flex-shrink-0 text-blue-500" />
                  <span className="text-foreground">{profile.department_name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="mx-5 border-t border-border" />

          {/* Academic Details */}
          <div className="px-5 pt-3 pb-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
              Academic Details
            </p>
            <ul className="space-y-1.5 text-xs">
              {gpa && (
                <li className="flex items-start gap-1.5">
                  <span className="text-blue-500 mt-0.5">&#8226;</span>
                  <span><span className="font-semibold text-foreground">GPA:</span> {gpa.gpa.toFixed(2)} / 4.0</span>
                </li>
              )}
              <li className="flex items-start gap-1.5">
                <span className="text-blue-500 mt-0.5">&#8226;</span>
                <span><span className="font-semibold text-foreground">Enrolled:</span> {profile.enrollment_year}</span>
              </li>
              {gpa && (
                <li className="flex items-start gap-1.5">
                  <span className="text-blue-500 mt-0.5">&#8226;</span>
                  <span><span className="font-semibold text-foreground">Credits Earned:</span> {gpa.total_credits_earned} / {gpa.total_credits_attempted}</span>
                </li>
              )}
              {degree && (
                <li className="flex items-start gap-1.5">
                  <span className="text-blue-500 mt-0.5">&#8226;</span>
                  <span><span className="font-semibold text-foreground">Progress:</span> {degree.completion_percentage.toFixed(0)}% complete</span>
                </li>
              )}
            </ul>
          </div>

          {/* View Full Profile button */}
          <div className="px-5 pb-4">
            <button
              onClick={() => { navigate('/student/progress'); onClose() }}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
            >
              View Full Profile
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuthStore()
  const { data: profile } = useProfile()
  const { data: announcements = [] } = useAnnouncements()
  const navigate = useNavigate()
  const [showProfile, setShowProfile] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [seenVersion, setSeenVersion] = useState(0)

  const recentAnnouncements = useMemo(() => filterRecentAnnouncements(announcements), [announcements])
  const unseenCount = useMemo(() => {
    void seenVersion // re-run when seen list changes
    const seen = getSeenIds()
    return recentAnnouncements.filter((a) => !seen.includes(a.id)).length
  }, [recentAnnouncements, seenVersion])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleToggleNotifications = useCallback(() => {
    setShowNotifications((v) => !v)
    setShowProfile(false)
  }, [])

  const initials = profile
    ? `${profile.first_name[0]}${profile.last_name[0]}`
    : '?'

  return (
    <aside className="flex flex-col h-full w-64 bg-sidebar text-sidebar-foreground">
      {/* Logo + Bell */}
      <div className="relative flex items-center justify-between px-5 py-5 border-b border-sidebar-muted">
        <div className="flex items-center gap-3">
          <div className="size-9 bg-sidebar-accent rounded-lg flex items-center justify-center flex-shrink-0">
            <svg className="size-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">IUL Assistant</p>
            <p className="text-xs text-sidebar-foreground/60">Student Portal</p>
          </div>
        </div>

        {/* Bell icon */}
        <button
          onClick={handleToggleNotifications}
          className="relative p-2 rounded-lg text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-muted transition-colors"
        >
          <Bell className="size-5" />
          {unseenCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold ring-2 ring-sidebar animate-in zoom-in duration-200">
              {unseenCount}
            </span>
          )}
        </button>

        {/* Notifications dropdown */}
        {showNotifications && <NotificationsPanel onClose={() => setShowNotifications(false)} onSeenChange={() => setSeenVersion((v) => v + 1)} />}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 space-y-1">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-sidebar-accent text-white'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-muted hover:text-sidebar-foreground',
              )
            }
          >
            <Icon className="size-5 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="relative px-3 pb-4 border-t border-sidebar-muted pt-4 space-y-1">
        {showProfile && <StudentProfileCard onClose={() => setShowProfile(false)} />}
        <div className="flex items-center justify-between px-3 py-2 text-sidebar-foreground/60">
          <button
            onClick={() => { setShowProfile((v) => !v); setShowNotifications(false) }}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          >
            <Avatar size="sm" className="size-7 cursor-pointer ring-2 ring-sidebar-muted">
              <AvatarFallback className="bg-blue-600 text-white text-[10px] font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="text-xs">{profile ? `${profile.first_name} ${profile.last_name}` : 'Student'}</span>
          </button>
          <ThemeToggle />
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full justify-start rounded-lg text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-muted hover:text-sidebar-foreground"
        >
          <LogOut className="size-5" />
          Logout
        </Button>
      </div>
    </aside>
  )
}

function MobileBellButton() {
  const { data: announcements = [] } = useAnnouncements()
  const { data: profile } = useProfile()
  const [showNotifications, setShowNotifications] = useState(false)
  const [seenVersion, setSeenVersion] = useState(0)

  const recentAnnouncements = useMemo(() => filterRecentAnnouncements(announcements), [announcements])
  const unseenCount = useMemo(() => {
    void seenVersion
    const seen = getSeenIds()
    return recentAnnouncements.filter((a) => !seen.includes(a.id)).length
  }, [recentAnnouncements, seenVersion])

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setShowNotifications((v) => !v)}
        className="relative"
      >
        <Bell className="size-5" />
        {unseenCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[16px] h-[16px] px-0.5 rounded-full bg-red-500 text-white text-[9px] font-bold ring-2 ring-card">
            {unseenCount}
          </span>
        )}
      </Button>
      {showNotifications && <NotificationsPanel onClose={() => setShowNotifications(false)} onSeenChange={() => setSeenVersion((v) => v + 1)} />}
    </div>
  )
}

export default function StudentLayout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden md:flex flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      <Sheet open={open} onOpenChange={setOpen}>
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Mobile header */}
          <header className="md:hidden flex items-center justify-between px-4 py-3 bg-card border-b border-border shadow-sm">
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm">
                <Menu className="size-6" />
              </Button>
            </SheetTrigger>
            <span className="font-semibold text-foreground">IUL Assistant</span>
            <div className="flex items-center gap-1">
              <MobileBellButton />
              <ThemeToggle />
            </div>
          </header>

          {/* Page outlet */}
          <main className="flex-1 overflow-hidden">
            <Outlet />
          </main>
        </div>

        <SheetContent side="left" className="p-0 w-64">
          <Sidebar onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  )
}
