import type { LucideIcon } from 'lucide-react'
import {
  Sparkles, LayoutGrid, BookOpen, Calendar, ListPlus, TrendingUp,
  GraduationCap, ClipboardList, UserCheck, FileText, Wallet, Users,
  Landmark, Building2, CalendarRange, Layers, Bell, HelpCircle, Upload,
  BarChart2, KeyRound, Lightbulb, Radar,
} from 'lucide-react'
import type { Role } from '@/routes.config'

/**
 * Single source of truth for the navigation sidebar. Each item is shown when the
 * user holds at least one role in `permission`. A multi-role user therefore sees
 * the UNION of items (order is preserved from this list).
 *
 * Paths are role-agnostic and line up with `routes.config.ts`.
 */
export interface SidebarItem {
  name: string
  path: string
  permission: Role[]
  icon: LucideIcon
  /** Optional notification count (e.g. unread announcements). */
  badge?: number
  enabled: boolean
}

const ALL: Role[] = ['student', 'professor', 'department_head', 'dean', 'admin']

export const sidebarItems: SidebarItem[] = [
  { name: 'AI Assistant',    path: '/assistant',       permission: ALL,                                          icon: Sparkles,      enabled: true },
  { name: 'Overview',        path: '/dashboard',       permission: ['professor', 'department_head', 'dean', 'admin'], icon: LayoutGrid, enabled: true },
  { name: 'Courses',         path: '/courses',         permission: ['student', 'professor', 'department_head', 'admin'], icon: BookOpen, enabled: true },
  { name: 'Schedule',        path: '/schedule',        permission: ALL,                                          icon: Calendar,      enabled: true },
  { name: 'Registration',    path: '/registration',    permission: ['student'],                                  icon: ListPlus,      enabled: true },
  { name: 'Degree Progress', path: '/progress',        permission: ['student'],                                  icon: TrendingUp,    enabled: true },
  { name: 'Course Planner',  path: '/planner',         permission: ['student'],                                  icon: Lightbulb,     enabled: true },
  { name: 'My Skills',       path: '/skills',          permission: ['student'],                                  icon: Radar,         enabled: true },
  { name: 'Transcript',      path: '/transcript',      permission: ['student'],                                  icon: GraduationCap, enabled: true },
  { name: 'Exams',           path: '/exams',           permission: ['student', 'professor', 'department_head', 'dean'], icon: ClipboardList, enabled: true },
  { name: 'Attendance',      path: '/attendance',      permission: ['student', 'professor'],                     icon: UserCheck,     enabled: true },
  { name: 'Materials',       path: '/materials',       permission: ['student', 'professor'],                     icon: FileText,      enabled: true },
  { name: 'Fees & Tuition',  path: '/fees',            permission: ['student'],                                  icon: Wallet,        enabled: true },
  { name: 'Students',        path: '/students',        permission: ['department_head', 'admin'],                 icon: Users,         enabled: true },
  { name: 'Professors',      path: '/professors',      permission: ['department_head', 'admin'],                 icon: GraduationCap, enabled: true },
  { name: 'Deans',           path: '/deans',           permission: ['admin'],                                    icon: Landmark,      enabled: true },
  { name: 'Departments',     path: '/departments',     permission: ['dean'],                                     icon: Building2,     enabled: true },
  { name: 'Semesters',       path: '/semesters',       permission: ['admin'],                                    icon: CalendarRange, enabled: true },
  { name: 'Course Sections', path: '/course-sections', permission: ['admin'],                                    icon: Layers,        enabled: true },
  { name: 'Announcements',   path: '/announcements',   permission: ['admin'],                                    icon: Bell,          enabled: true },
  { name: 'FAQs',            path: '/faqs',            permission: ['admin'],                                    icon: HelpCircle,    enabled: true },
  { name: 'Documents',       path: '/documents',       permission: ['admin'],                                    icon: Upload,        enabled: true },
  { name: 'Analytics',       path: '/analytics',       permission: ['admin'],                                    icon: BarChart2,     enabled: true },
  { name: 'Account',         path: '/account',         permission: ALL,                                          icon: KeyRound,      enabled: true },
]

/** Sidebar items visible to a (possibly multi-role) user — the union of roles. */
export function getSidebarItems(roles: Role[]): SidebarItem[] {
  return sidebarItems.filter(
    (item) => item.enabled && item.permission.some((p) => roles.includes(p)),
  )
}
