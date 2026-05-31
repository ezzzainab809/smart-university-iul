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
                <div className="size-12 rounded-full bg-admin-accent flex items-center justify-center flex-shrink-0">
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
    <aside className="flex flex-col h-full w-64 bg-slate-900 dark:bg-slate-950 text-slate-100">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-700">
        <div className="size-9 bg-admin-accent rounded-lg flex items-center justify-center flex-shrink-0">
          <Shield className="size-5 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold leading-tight">IUL Assistant</p>
          <p className="text-xs text-slate-400">Admin Panel</p>
        </div>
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
                  ? 'bg-admin-accent text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white',
              )
            }
          >
            <Icon className="size-5 flex-shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 pb-4 border-t border-slate-700 pt-4 space-y-1">
        <div className="flex items-center justify-between px-3 py-2 text-slate-400">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex items-center gap-3 hover:text-white transition-colors cursor-pointer"
            title="View admin profile"
          >
            <Shield className="size-5" />
            <span className="text-xs">Admin</span>
          </button>
          <ThemeToggle />
        </div>
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 w-full justify-start rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="size-5" />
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
