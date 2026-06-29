import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { useAuthStore } from '@/stores/auth-store'
import { getSidebarItems } from '@/sidebar.config'
import { ROLE_PRIORITY, type Role } from '@/routes.config'
import { LogOut, Menu, Sparkles, X } from 'lucide-react'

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

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const roles = useAuthStore((s) => s.roles) as Role[]
  const user = useAuthStore((s) => s.user)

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
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div className="size-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}>
          <Sparkles className="size-5" style={{ color: SAND }} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight" style={{ color: NAVY_DARK }}>IUL Assistant</p>
          <p className="text-[10px] tracking-[0.18em] uppercase mt-0.5 truncate" style={{ color: GOLD }}>{portalLabel}</p>
        </div>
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
      <div className="px-3 pb-4 pt-3 space-y-1" style={{ borderTop: `1px solid ${BORDER}` }}>
        <div className="flex items-center justify-between px-2 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}>
              <span className="text-xs font-semibold">{displayName.slice(0, 1).toUpperCase()}</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium truncate" style={{ color: NAVY_DARK }}>{displayName}</p>
              <p className="text-[10px] truncate" style={{ color: GOLD }}>{roleSummary}</p>
            </div>
          </div>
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
