import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, UserRole } from '@/types'
import { queryClient } from '@/lib/query-client'

interface AuthState {
  token: string | null
  /** All roles this user can switch into. */
  roles: UserRole[]
  /** The role currently in use for this session. */
  role: UserRole | null
  user: User | null
  isAuthenticated: boolean
  isStudent: boolean
  isAdmin: boolean
  isProfessor: boolean
  isDepartmentHead: boolean
  isDean: boolean
  /** True if the user holds more than one role; the header shows a switcher. */
  hasMultipleRoles: boolean
  login: (token: string, role: UserRole, roles?: UserRole[]) => void
  setActiveRole: (token: string, role: UserRole) => void
  logout: () => void
  setUser: (user: User) => void
}

function computeDerived(
  token: string | null,
  role: UserRole | null,
  roles: UserRole[],
) {
  return {
    isAuthenticated: Boolean(token),
    isStudent: role === 'student',
    isAdmin: role === 'admin',
    isProfessor: role === 'professor',
    isDepartmentHead: role === 'department_head',
    isDean: role === 'dean',
    hasMultipleRoles: roles.length > 1,
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      roles: [],
      role: null,
      user: null,
      isAuthenticated: false,
      isStudent: false,
      isAdmin: false,
      isProfessor: false,
      isDepartmentHead: false,
      isDean: false,
      hasMultipleRoles: false,

      login: (token, role, roles) => {
        const r = roles ?? [role]
        // Drop any previous user's cached data so a new sign-in never shows
        // the prior account's profile, schedule, etc.
        queryClient.clear()
        set({
          token,
          role,
          roles: r,
          ...computeDerived(token, role, r),
        })
      },

      setActiveRole: (token, role) => {
        // Switching the active role changes which data is shown — clear caches.
        queryClient.clear()
        return set((state) => ({
          token,
          role,
          ...computeDerived(token, role, state.roles),
        }))
      },

      logout: () => {
        // Clear all cached data on sign-out so the next user starts clean.
        queryClient.clear()
        set({
          token: null,
          role: null,
          roles: [],
          user: null,
          ...computeDerived(null, null, []),
        })
      },

      setUser: (user) => set({ user }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        token: state.token,
        role: state.role,
        roles: state.roles,
      }),
      merge: (persisted, current) => {
        const p = persisted as Partial<AuthState> | undefined
        const token = p?.token ?? null
        const role = (p?.role ?? null) as UserRole | null
        const roles = (p?.roles ?? (role ? [role] : [])) as UserRole[]
        return {
          ...current,
          token,
          role,
          roles,
          ...computeDerived(token, role, roles),
        }
      },
    },
  ),
)
