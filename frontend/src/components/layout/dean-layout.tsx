import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Sparkles, LayoutGrid, Building2, KeyRound,
  LogOut, Menu, Landmark, X,Calendar, ClipboardList,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useDeanProfile } from '@/hooks/queries/use_dean_queries'
import { ThemeToggle } from '@/components/theme-toggle'

const IUL_NAVY = 'var(--iul-navy)'
const IUL_NAVY_DARK = 'var(--iul-navy-dark)'
const IUL_ACCENT_DARK = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const TEXT_BODY = 'var(--iul-text-body)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'

const NAV = [
  { to: '/dean/assistant',   icon: Sparkles,   label: 'AI Assistant' },
  { to: '/dean/dashboard',   icon: LayoutGrid, label: 'Overview' },
  { to: '/dean/departments', icon: Building2,  label: 'Departments' },
  { to: '/dean/schedule',    icon: Calendar,      label: 'Schedule' }, 
  { to: '/dean/exams',       icon: ClipboardList, label: 'Exams' },
  { to: '/dean/account',     icon: KeyRound,   label: 'Account' },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const { data: profile } = useDeanProfile()

  const handleLogout = () => {
    logout()
    navigate('/dean/login')
  }

  const fullName = profile ? `${profile.first_name} ${profile.last_name}` : '—'
  const initials = profile
    ? `${profile.first_name?.[0] ?? ''}${profile.last_name?.[0] ?? ''}`.toUpperCase()
    : '—'
  const facultyCode = profile?.faculty?.code ?? ''

  return (
    <div className="flex flex-col h-full w-full" style={{ backgroundColor: CARD, borderRight: `1px solid ${BORDER}` }}>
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
            Dean{facultyCode ? ` · ${facultyCode}` : ''}
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-5 px-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold px-3 pb-3" style={{ color: GOLD }}>
          Faculty
        </p>
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            end={to === '/dean/dashboard'}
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
                  <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r" style={{ backgroundColor: GOLD }} />
                )}
                <Icon className="size-4 shrink-0 transition-colors" style={{ color: isActive ? '#ffffff' : IUL_ACCENT_DARK }} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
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
      </div>
    </div>
  )
}

export default function DeanLayout() {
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
          <span className="font-serif text-sm flex items-center gap-2" style={{ color: IUL_NAVY }}>
            <Landmark className="size-4" /> Dean Portal
          </span>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
