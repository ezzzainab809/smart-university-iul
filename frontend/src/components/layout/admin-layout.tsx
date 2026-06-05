import { useState } from 'react'
import { NavLink, useNavigate, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth-store'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { getMe } from '@/api/auth'
import { cn } from '@/lib/utils'
import {
  LayoutGrid, BookOpen, Calendar, Bell, HelpCircle, Landmark,Sparkles,
  Upload, BarChart2, LogOut, Menu, Shield, Users, GraduationCap, Mail, IdCard, Clock, X,
  CalendarRange, Layers, KeyRound,
} from 'lucide-react'

// Shared IUL theme tokens — matches the Student / Dean / HoD portal sidebars.
const IUL_NAVY = 'var(--iul-navy)'
const IUL_NAVY_DARK = 'var(--iul-navy-dark)'
const IUL_NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const SAND = 'var(--iul-sand)'
const TEXT_BODY = 'var(--iul-text-body)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'

const NAV = [
  { to: '/admin/dashboard', icon: LayoutGrid, label: 'Dashboard' },
  { to: '/admin/students', icon: Users, label: 'Students' },
  { to: '/admin/professors', icon: GraduationCap, label: 'Professors' },
  { to: '/admin/deans', icon: Landmark, label: 'Deans' },
  { to: '/admin/courses', icon: BookOpen, label: 'Courses' },
  { to: '/admin/semesters', icon: CalendarRange, label: 'Semesters' },
  { to: '/admin/course-sections', icon: Layers, label: 'Course Sections' },
  { to: '/admin/schedules', icon: Calendar, label: 'Schedules' },
  { to: '/admin/announcements', icon: Bell, label: 'Announcements' },
  { to: '/admin/faqs', icon: HelpCircle, label: 'FAQs' },
  { to: '/admin/documents', icon: Upload, label: 'Documents' },
  { to: '/admin/analytics', icon: BarChart2, label: 'Analytics' },
  { to: '/admin/assistant', icon: Sparkles, label: 'AI Assistant' },
  { to: '/admin/account', icon: KeyRound, label: 'Account' },
]

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

function ProfilePopover({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: me, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    enabled: open,
  })

  if (!open) return null

  return (
    <>
      {/* Click-outside backdrop (transparent) */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      {/* Popover card — anchored next to the sidebar, above the Admin button */}
      <div className="fixed left-64 bottom-20 ml-3 w-80 z-50 bg-card border border-border rounded-lg shadow-xl animate-in fade-in slide-in-from-left-2">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">Admin Profile</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-6 w-1/2" />
            </div>
          ) : me ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="size-12 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_NAVY_SOFT})` }}>
                  <Shield className="size-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{me.email}</p>
                  <Badge className="mt-1 capitalize text-xs">{me.roles?.[0] ?? 'admin'}</Badge>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-2.5 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="size-4 flex-shrink-0" />
                  <span className="font-medium text-foreground">Email:</span>
                  <span className="truncate text-xs">{me.email}</span>
                </div>

                <div className="flex items-center gap-2 text-muted-foreground">
                  <IdCard className="size-4 flex-shrink-0" />
                  <span className="font-medium text-foreground">ID:</span>
                  <span className="text-xs">#{me.id}</span>
                </div>

                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="size-4 flex-shrink-0" />
                  <span className="font-medium text-foreground">Since:</span>
                  <span className="text-xs">{formatDate(me.created_at)}</span>
                </div>

                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-4 flex-shrink-0 flex items-center justify-center">
                    <span className={cn('size-2 rounded-full', me.is_active ? 'bg-green-500' : 'bg-red-500')} />
                  </span>
                  <span className="font-medium text-foreground">Status:</span>
                  <span className="text-xs">{me.is_active ? 'Active' : 'Inactive'}</span>
                </div>

                {me.rfid_tag && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <IdCard className="size-4 flex-shrink-0" />
                    <span className="font-medium text-foreground">RFID:</span>
                    <span className="font-mono text-xs">{me.rfid_tag}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Could not load profile.</p>
          )}
        </div>
      </div>
    </>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuthStore()
  const navigate = useNavigate()
  const [profileOpen, setProfileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <aside className="flex flex-col h-full w-64" style={{ backgroundColor: CARD, borderRight: `1px solid ${BORDER}` }}>
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div
          className="size-9 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_NAVY_SOFT})` }}
        >
          <Shield className="size-5" style={{ color: SAND }} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight" style={{ color: IUL_NAVY_DARK }}>IUL Assistant</p>
          <p className="text-[10px] tracking-[0.22em] uppercase mt-0.5" style={{ color: GOLD }}>Admin Panel</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-5 px-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold px-3 pb-3" style={{ color: GOLD }}>
          Management
        </p>
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            end={to === '/admin/dashboard'}
            className="relative flex items-center gap-3 pl-3 pr-3 py-2.5 rounded-lg text-[13px] font-medium transition-all overflow-hidden"
            style={({ isActive }) =>
              isActive
                ? {
                    background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_NAVY_SOFT})`,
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
                <Icon className="size-4 flex-shrink-0" style={{ color: isActive ? '#ffffff' : IUL_NAVY_SOFT }} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 pb-4 pt-3 space-y-1" style={{ borderTop: `1px solid ${BORDER}` }}>
        <div className="flex items-center justify-between px-2 py-1.5">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-2.5 transition-opacity hover:opacity-80 cursor-pointer"
            title="View admin profile"
          >
            <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_NAVY_SOFT})` }}>
              <Shield className="size-4" style={{ color: '#fff' }} />
            </div>
            <span className="text-xs font-medium" style={{ color: IUL_NAVY_DARK }}>Admin</span>
          </button>
          <ThemeToggle />
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full justify-start rounded-lg text-[13px] font-medium hover:bg-black/5"
          style={{ color: TEXT_BODY }}
        >
          <LogOut className="size-4" style={{ color: IUL_NAVY_SOFT }} />
          Logout
        </Button>
      </div>

      <ProfilePopover open={profileOpen} onClose={() => setProfileOpen(false)} />
    </aside>
  )
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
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
            <span className="font-semibold text-foreground">IUL Admin</span>
            <ThemeToggle />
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
