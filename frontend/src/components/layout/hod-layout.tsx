import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  AlertCircle, AlertTriangle, Bell, CheckCircle2, Circle, Clock,
  Info, KeyRound, LayoutGrid, LogOut, Menu, Sparkles, Users, X, GraduationCap,BookOpen,Calendar,ClipboardList,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useHodAnnouncements, useHodProfile } from '@/hooks/queries/use_hod_queries'
import { ThemeToggle } from '@/components/theme-toggle'
import type { Announcement } from '@/types'
import { cn } from '@/lib/utils'

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000
const SEEN_KEY = 'iul-hod-seen-announcements'

function getSeenIds(): number[] {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') } catch { return [] }
}
function markSeen(ids: number[]) {
  const merged = [...new Set([...getSeenIds(), ...ids])]
  localStorage.setItem(SEEN_KEY, JSON.stringify(merged))
}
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
  return `${Math.floor(hrs / 24)}d ago`
}
function filterRecent(announcements: Announcement[]) {
  const cutoff = Date.now() - TWO_DAYS_MS
  return announcements
    .filter((a) => a.is_active && parseAsUtc(a.created_at) >= cutoff)
    .sort((a, b) => parseAsUtc(b.created_at) - parseAsUtc(a.created_at))
}
// Bell shows only what's directed AT the HoD (global or department_head-targeted),
// excluding announcements the HoD themselves authored — their outbound mail
// shouldn't ring their own bell.
function isForHod(a: Announcement, ownUserId: number | null | undefined) {
  if (ownUserId != null && a.created_by_user_id === ownUserId) return false
  return a.target_roles.length === 0 || a.target_roles.includes('department_head')
}

const PRIORITY_CONFIG = {
  high:   { icon: AlertTriangle, color: 'text-red-500',   bg: 'bg-red-50',   border: 'border-red-200',   label: 'High'   },
  normal: { icon: AlertCircle,   color: 'text-amber-500', bg: 'bg-amber-50', border: 'border-amber-200', label: 'Normal' },
  low:    { icon: Info,          color: 'text-blue-500',  bg: 'bg-blue-50',  border: 'border-blue-200',  label: 'Low'    },
} as const

const IUL_NAVY = 'var(--iul-navy)'
const IUL_NAVY_DARK = 'var(--iul-navy-dark)'
const IUL_ACCENT_DARK = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const TEXT_BODY = 'var(--iul-text-body)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'

const NAV = [
  { to: '/hod/assistant',  icon: Sparkles,    label: 'AI Assistant' },
  { to: '/hod/dashboard',  icon: LayoutGrid,  label: 'Overview' },
  { to: '/hod/professors', icon: Users,       label: 'Professors' },
  { to: '/hod/students',   icon: GraduationCap,  label: 'Students' }, 
  { to: '/hod/courses',    icon: BookOpen,      label: 'Courses' },
  { to: '/hod/schedule',   icon: Calendar,      label: 'Schedule' },
  { to: '/hod/exams',      icon: ClipboardList, label: 'Exams' },
  { to: '/hod/account',    icon: KeyRound,    label: 'Account' },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const { data: profile } = useHodProfile()

  const handleLogout = () => {
    logout()
    navigate('/hod/login')
  }

  const fullName = profile ? `${profile.first_name} ${profile.last_name}` : '—'
  const initials = profile
    ? `${profile.first_name?.[0] ?? ''}${profile.last_name?.[0] ?? ''}`.toUpperCase()
    : '—'
  const deptCode = profile?.department?.code ?? ''

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: CARD, borderRight: `1px solid ${BORDER}` }}>
      {/* Profile */}
      <div className="px-5 pt-6 pb-5 flex items-center gap-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div
          className="size-10 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold"
          style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})` }}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate leading-tight" style={{ color: IUL_NAVY_DARK }}>
            {fullName}
          </p>
          <p className="text-[10px] tracking-[0.22em] uppercase mt-1 truncate" style={{ color: GOLD }}>
            Dept. Head{deptCode ? ` · ${deptCode}` : ''}
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-5 px-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold px-3 pb-3" style={{ color: GOLD }}>
          Department
        </p>
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            end={to === '/hod/dashboard'}
            className="relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-lg text-[13px] font-medium transition-all overflow-hidden"
            style={({ isActive }) =>
              isActive
                ? {
                    background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})`,
                    color: '#ffffff',
                    boxShadow: '0 4px 12px -4px rgba(31,42,56,0.3)',
                  }
                : { color: TEXT_BODY, backgroundColor: 'transparent' }
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r"
                    style={{ backgroundColor: GOLD }}
                  />
                )}
                <Icon
                  className="size-4 shrink-0 transition-colors"
                  style={{ color: isActive ? '#ffffff' : IUL_ACCENT_DARK }}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer — Sign Out + Bell, same pattern as professor layout */}
      <div className="px-3 pb-4 pt-3 flex items-center gap-1" style={{ borderTop: `1px solid ${BORDER}` }}>
        <button
          onClick={handleLogout}
          className="flex-1 flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors hover:bg-slate-50"
          style={{ color: TEXT_BODY }}
        >
          <LogOut className="size-4" style={{ color: IUL_ACCENT_DARK }} />
          Sign Out
        </button>
        <ThemeToggle />
        <HeaderBell />
      </div>
    </div>
  )
}

function NotificationsPanel({ onClose, onSeenChange }: { onClose: () => void; onSeenChange: () => void }) {
  const { data: announcements = [] } = useHodAnnouncements()
  const { data: profile } = useHodProfile()
  const ownUserId = profile?.user_id ?? null
  const panelRef = useRef<HTMLDivElement>(null)
  const [seenLocal, setSeenLocal] = useState<number[]>(getSeenIds)
  const recent = useMemo(
    () => filterRecent(announcements).filter((a) => isForHod(a, ownUserId)),
    [announcements, ownUserId],
  )

  const unseenCount = recent.filter((a) => !seenLocal.includes(a.id)).length

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [onClose])

  const toggleRead = (id: number) => {
    const current = getSeenIds()
    if (current.includes(id)) {
      localStorage.setItem(SEEN_KEY, JSON.stringify(current.filter((x) => x !== id)))
    } else {
      markSeen([id])
    }
    setSeenLocal(getSeenIds())
    onSeenChange()
  }

  return (
    <div
      ref={panelRef}
      className="absolute left-0 bottom-full mb-2 w-96 max-h-[28rem] overflow-y-auto bg-white rounded-md border border-border shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Bell className="size-4" style={{ color: IUL_NAVY }} />
          <h3 className="text-sm font-semibold">Notifications</h3>
          {unseenCount > 0 && (
            <span className="text-[10px] text-muted-foreground">({unseenCount} new)</span>
          )}
        </div>
        <button onClick={onClose} className="p-1 rounded-full hover:bg-muted">
          <X className="size-4" />
        </button>
      </div>

      {recent.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <Bell className="size-8 mx-auto opacity-30 mb-2" />
          <p className="text-sm text-muted-foreground">No new announcements</p>
        </div>
      ) : (
        recent.map((a, i) => {
          const cfg = PRIORITY_CONFIG[a.priority] ?? PRIORITY_CONFIG.low
          const PriorityIcon = cfg.icon
          const isRead = seenLocal.includes(a.id)
          return (
            <div
              key={a.id}
              className={cn(
                'px-4 py-3 border-l-4 transition-colors',
                cfg.border,
                isRead ? 'bg-white opacity-60' : cfg.bg,
                i < recent.length - 1 && 'border-b border-border',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <PriorityIcon className={cn('size-4 flex-shrink-0 mt-0.5', cfg.color)} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">{a.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{a.content}</p>
                  </div>
                </div>
                <button
                  onClick={() => toggleRead(a.id)}
                  title={isRead ? 'Mark as unread' : 'Mark as read'}
                  className={cn(
                    'p-1 rounded-full',
                    isRead ? 'text-green-500' : 'text-muted-foreground/40 hover:text-green-500',
                  )}
                >
                  {isRead ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
                </button>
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
  )
}

function HeaderBell() {
  const { data: announcements = [] } = useHodAnnouncements()
  const { data: profile } = useHodProfile()
  const ownUserId = profile?.user_id ?? null
  const [open, setOpen] = useState(false)
  const [seenVersion, setSeenVersion] = useState(0)
  const recent = useMemo(
    () => filterRecent(announcements).filter((a) => isForHod(a, ownUserId)),
    [announcements, ownUserId],
  )

  const unseenCount = useMemo(() => {
    void seenVersion
    const seen = getSeenIds()
    return recent.filter((a) => !seen.includes(a.id)).length
  }, [recent, seenVersion])

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-full hover:bg-muted transition-colors"
        title="Notifications"
        style={{ color: IUL_NAVY }}
      >
        <Bell className="size-5" />
        {unseenCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold ring-2 ring-white">
            {unseenCount}
          </span>
        )}
      </button>
      {open && <NotificationsPanel onClose={() => setOpen(false)} onSeenChange={() => setSeenVersion((v) => v + 1)} />}
    </div>
  )
}

export default function HodLayout() {
  const [open, setOpen] = useState(false)
  const BG_CREAM = 'var(--iul-bg-page)'

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: BG_CREAM }}>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative w-64 h-full">
            <button
              onClick={() => setOpen(false)}
              className="absolute top-3 right-3 z-10 p-1 rounded-sm"
              style={{ color: TEXT_BODY }}
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile-only top bar */}
        <header
          className="md:hidden flex items-center gap-3 px-4 py-3"
          style={{ backgroundColor: CARD, borderBottom: `1px solid ${BORDER}` }}
        >
          <button
            onClick={() => setOpen(true)}
            className="p-1 rounded-sm"
            style={{ color: IUL_NAVY }}
            aria-label="Open menu"
          >
            <Menu className="size-6" />
          </button>
          <span className="font-serif text-sm" style={{ color: IUL_NAVY }}>
            Department Head Portal
          </span>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
