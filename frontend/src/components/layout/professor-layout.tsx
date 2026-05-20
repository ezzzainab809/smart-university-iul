import { useState } from 'react'
import { NavLink, useNavigate, Outlet } from 'react-router-dom'
import { LayoutGrid, BookOpen, Calendar, LogOut, Menu, GraduationCap, X } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'
import { useProfessorProfile } from '@/hooks/queries/use-professor-queries'
import logo from '@/assets/iul/iul.png'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const NAV = [
  { to: '/professor/dashboard', icon: LayoutGrid, label: 'Overview' },
  { to: '/professor/courses', icon: BookOpen, label: 'My Courses' },
  { to: '/professor/schedule', icon: Calendar, label: 'Teaching Schedule' },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const { data: profile } = useProfessorProfile()

  const handleLogout = () => {
    logout()
    navigate('/professor/login')
  }

  const fullName = profile ? `${profile.first_name} ${profile.last_name}` : '—'
  const title = profile?.title ?? 'Professor'

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: '#ffffff', borderRight: `1px solid ${BORDER}` }}>
      {/* Brand */}
      <div className="px-5 py-5 flex items-center gap-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div
          className="size-10 rounded-md flex items-center justify-center"
          style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_SAND}` }}
        >
          <img src={logo} alt="IUL" className="h-7 object-contain" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-serif text-[14px]" style={{ color: IUL_NAVY }}>
            Professor Portal
          </span>
          <span className="text-[9px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL_ACCENT_DARK }}>
            Islamic University of Lebanon
          </span>
        </div>
      </div>

      {/* Profile card */}
      <div className="px-5 py-5" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div
          className="p-4 rounded-sm flex items-center gap-3"
          style={{ backgroundColor: BG_CREAM, border: `1px solid ${IUL_SAND}` }}
        >
          <div
            className="size-10 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: IUL_NAVY }}
          >
            <GraduationCap className="size-5" style={{ color: IUL_SAND }} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: IUL_NAVY_DARK }}>
              {fullName}
            </p>
            <p className="text-[10px] tracking-[0.2em] uppercase mt-0.5 truncate" style={{ color: IUL_ACCENT_DARK }}>
              {title}
            </p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-1">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold px-3 pb-2" style={{ color: TEXT_MUTED }}>
          Teaching
        </p>
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            end={to === '/professor/dashboard'}
            className="flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-colors"
            style={({ isActive }) =>
              isActive
                ? { backgroundColor: IUL_NAVY, color: '#ffffff' }
                : { color: TEXT_BODY, backgroundColor: 'transparent' }
            }
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 pb-4 pt-3" style={{ borderTop: `1px solid ${BORDER}` }}>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full rounded-sm text-sm font-medium transition-colors hover:bg-slate-100"
          style={{ color: TEXT_BODY }}
        >
          <LogOut className="size-4" />
          Sign Out
        </button>
      </div>
    </div>
  )
}

export default function ProfessorLayout() {
  const [open, setOpen] = useState(false)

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
        <header
          className="md:hidden flex items-center justify-between px-4 py-3"
          style={{ backgroundColor: '#ffffff', borderBottom: `1px solid ${BORDER}` }}
        >
          <button onClick={() => setOpen(true)} className="p-1 rounded-sm" style={{ color: IUL_NAVY }}>
            <Menu className="size-6" />
          </button>
          <span className="font-serif text-sm" style={{ color: IUL_NAVY }}>
            Professor Portal
          </span>
          <div className="size-8" />
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
