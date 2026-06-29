import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { useAuthStore } from '@/stores/auth-store'
import { getSidebarItems } from '@/sidebar.config'
import { ROLE_PRIORITY, type Role } from '@/routes.config'
import client from '@/api/client'
import type { Announcement } from '@/types'
import { LogOut, Menu, Sparkles, X, Bell, Mail, KeyRound, ShieldCheck } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const SAND = 'var(--iul-sand)'
const TEXT_BODY = 'var(--iul-text-body)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'

const PORTAL_LABEL: Record<Role, string> = {
  student: 'Student Portal',
  professor: 'Professor Portal',
  department_head: 'Department Head',
  dean: 'Dean Portal',
  admin: 'Admin Panel',
}

function primaryRole(roles: Role[]): Role | null {
  for (const r of ROLE_PRIORITY) if (roles.includes(r)) return r
  return null
}

// ─── Notification bell ──────────────────────────────────────────────────────
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000
const SEEN_KEY = 'iul-seen-announcements'

function getSeenIds(): number[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
  } catch {
    return []
  }
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/** Announcements visible to this user (the backend already scopes them),
 *  kept to active ones from the last two days. */
function useRecentAnnouncements() {
  const isAuthed = useAuthStore((s) => s.isAuthenticated)
  return useQuery({
    queryKey: ['announcements', 'portal'],
    enabled: isAuthed,
    queryFn: async () => {
      const { data } = await client.get<Announcement[]>('/api/announcements/', {
        params: { active_only: true },
      })
      const cutoff = Date.now() - TWO_DAYS_MS
      return data
        .filter((a) => a.is_active && new Date(a.created_at).getTime() >= cutoff)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    },
    refetchInterval: 60_000,
  })
}

function NotificationBell() {
  const { data: recent = [] } = useRecentAnnouncements()
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState<number[]>(getSeenIds)
  const ref = useRef<HTMLDivElement>(null)

  const unseen = useMemo(
    () => recent.filter((a) => !seen.includes(a.id)).length,
    [recent, seen],
  )

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [open])

  const handleOpen = useCallback(() => {
    setOpen((v) => !v)
    // Mark everything currently shown as seen.
    if (!open) {
      const ids = recent.map((a) => a.id)
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids))
      setSeen(ids)
    }
  }, [open, recent])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={handleOpen}
        className="relative p-2 rounded-lg transition-colors hover:bg-black/5"
        style={{ color: NAVY_SOFT }}
        aria-label="Notifications"
      >
        <Bell className="size-5" />
        {unseen > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold"
            style={{ backgroundColor: '#c0392b', boxShadow: `0 0 0 2px ${CARD}` }}
          >
            {unseen}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute top-full right-0 mt-2 w-80 max-w-[85vw] rounded-xl border shadow-2xl z-50 overflow-hidden"
          style={{ backgroundColor: CARD, borderColor: BORDER }}
        >
          <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
            <Bell className="size-4" style={{ color: GOLD }} />
            <h3 className="text-sm font-bold" style={{ color: NAVY_DARK }}>Notifications</h3>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {recent.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 px-4">
                <Bell className="size-8 mb-2" style={{ color: 'var(--iul-text-muted)', opacity: 0.4 }} />
                <p className="text-sm" style={{ color: TEXT_BODY }}>No new announcements</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--iul-text-muted)' }}>Check back later</p>
              </div>
            ) : (
              recent.map((a) => (
                <div key={a.id} className="px-4 py-3 hover:bg-black/[0.03]" style={{ borderBottom: `1px solid ${BORDER}` }}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold" style={{ color: NAVY_DARK }}>{a.title}</p>
                    {a.priority === 'high' && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded" style={{ backgroundColor: 'rgba(192,57,43,0.12)', color: '#c0392b' }}>
                        High
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-1 line-clamp-3" style={{ color: TEXT_BODY }}>{a.content}</p>
                  <p className="text-[10px] mt-1.5" style={{ color: 'var(--iul-text-muted)' }}>{timeAgo(a.created_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Account card ─────────────────────────────────────────────────────────────
interface MeResponse {
  email: string
  roles: Role[]
  is_admin?: boolean
}

function AccountCard({ onClose, displayName, roleSummary }: { onClose: () => void; displayName: string; roleSummary: string }) {
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const { data: me } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => (await client.get<MeResponse>('/api/auth/me')).data,
  })

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [onClose])

  const email = me?.email ?? displayName
  const initial = email.slice(0, 1).toUpperCase()

  return (
    <div
      ref={ref}
      className="absolute bottom-full left-2 right-2 mb-2 rounded-xl border shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200"
      style={{ backgroundColor: CARD, borderColor: BORDER }}
    >
      <button onClick={onClose} className="absolute top-3 right-3 p-1 rounded-full hover:bg-black/5 z-10" style={{ color: TEXT_BODY }} aria-label="Close">
        <X className="size-4" />
      </button>

      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <div className="size-12 rounded-full flex items-center justify-center flex-shrink-0 text-white text-lg font-bold" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
          {initial}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold truncate" style={{ color: NAVY_DARK }}>{email}</p>
          <p className="text-[11px] mt-0.5 truncate" style={{ color: GOLD }}>{roleSummary}</p>
        </div>
      </div>

      <div className="px-4 pb-3 space-y-1.5 text-xs">
        {me?.email && (
          <div className="flex items-center gap-2.5">
            <Mail className="size-3.5 flex-shrink-0" style={{ color: NAVY_SOFT }} />
            <span className="truncate" style={{ color: TEXT_BODY }}>{me.email}</span>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="size-3.5 flex-shrink-0" style={{ color: NAVY_SOFT }} />
          <span style={{ color: TEXT_BODY }}>{roleSummary}</span>
        </div>
      </div>

      <div className="px-4 pb-4 pt-1" style={{ borderTop: `1px solid ${BORDER}` }}>
        <button
          onClick={() => { navigate('/account'); onClose() }}
          className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-white text-xs font-semibold transition-all hover:shadow-md"
          style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
        >
          <KeyRound className="size-3.5" />
          Account settings
        </button>
      </div>
    </div>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const roles = useAuthStore((s) => s.roles) as Role[]
  const user = useAuthStore((s) => s.user)
  const [showAccount, setShowAccount] = useState(false)

  const items = getSidebarItems(roles)
  const primary = primaryRole(roles)
  const portalLabel = primary ? PORTAL_LABEL[primary] : 'Portal'
  // A multi-role user sees every role's label so the union is obvious.
  const roleSummary = roles.length > 1
    ? roles.map((r) => PORTAL_LABEL[r].replace(' Portal', '').replace(' Panel', '')).join(' · ')
    : portalLabel
  const displayName = user?.email ?? 'Account'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="flex flex-col h-full w-64" style={{ backgroundColor: CARD, borderRight: `1px solid ${BORDER}` }}>
      {/* Brand + notification bell */}
      <div className="flex items-center justify-between gap-2 px-5 py-5" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
            <Sparkles className="size-5" style={{ color: SAND }} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight" style={{ color: NAVY_DARK }}>IUL Assistant</p>
            <p className="text-[10px] tracking-[0.18em] uppercase mt-0.5 truncate" style={{ color: GOLD }}>{portalLabel}</p>
          </div>
        </div>
        <NotificationBell />
      </div>

      {/* Navigation (union of all the user's roles) */}
      <nav className="flex-1 py-5 px-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold px-3 pb-3" style={{ color: GOLD }}>
          Menu
        </p>
        {items.map(({ name, path, icon: Icon, badge }) => (
          <NavLink
            key={path}
            to={path}
            onClick={onNavigate}
            className="relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-lg text-[13px] font-medium transition-all overflow-hidden"
            style={({ isActive }) =>
              isActive
                ? { background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#ffffff', boxShadow: '0 4px 12px -4px rgba(31,42,56,0.3)' }
                : { color: TEXT_BODY, backgroundColor: 'transparent' }
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r" style={{ backgroundColor: GOLD }} />}
                <Icon className="size-4 flex-shrink-0" style={{ color: isActive ? '#ffffff' : NAVY_SOFT }} />
                <span className="flex-1 truncate">{name}</span>
                {badge != null && badge > 0 && (
                  <span className="text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full inline-flex items-center justify-center" style={{ backgroundColor: '#c0392b', color: '#fff' }}>
                    {badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="relative px-3 pb-4 pt-3 space-y-1" style={{ borderTop: `1px solid ${BORDER}` }}>
        {showAccount && (
          <AccountCard onClose={() => setShowAccount(false)} displayName={displayName} roleSummary={roleSummary} />
        )}
        <div className="flex items-center justify-between px-2 py-1.5">
          <button
            onClick={() => setShowAccount((v) => !v)}
            className="flex items-center gap-2.5 min-w-0 hover:opacity-80 transition-opacity"
          >
            <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>
              <span className="text-xs font-semibold">{displayName.slice(0, 1).toUpperCase()}</span>
            </div>
            <div className="min-w-0 text-left">
              <p className="text-xs font-medium truncate" style={{ color: NAVY_DARK }}>{displayName}</p>
              <p className="text-[10px] truncate" style={{ color: GOLD }}>{roleSummary}</p>
            </div>
          </button>
          <ThemeToggle />
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full justify-start rounded-lg text-[13px] font-medium hover:bg-black/5"
          style={{ color: TEXT_BODY }}
        >
          <LogOut className="size-4" style={{ color: NAVY_SOFT }} />
          Logout
        </Button>
      </div>
    </aside>
  )
}

export default function PortalLayout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      {/* Desktop sidebar */}
      <div className="hidden md:flex flex-shrink-0">
        <SidebarContent />
      </div>

      {/* Mobile sidebar */}
      <Sheet open={open} onOpenChange={setOpen}>
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="md:hidden flex items-center justify-between px-4 py-3" style={{ backgroundColor: CARD, borderBottom: `1px solid ${BORDER}` }}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm"><Menu className="size-6" /></Button>
            </SheetTrigger>
            <span className="font-serif text-sm flex items-center gap-2" style={{ color: NAVY_DARK }}>
              <Sparkles className="size-4" style={{ color: GOLD }} /> IUL Assistant
            </span>
            <span className="w-8" />
          </header>

          <main className="flex-1 overflow-hidden">
            <Outlet />
          </main>
        </div>

        <SheetContent side="left" className="p-0 w-64">
          <button onClick={() => setOpen(false)} className="absolute top-3 right-3 z-10 p-1" style={{ color: TEXT_BODY }} aria-label="Close menu">
            <X className="size-5" />
          </button>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  )
}
