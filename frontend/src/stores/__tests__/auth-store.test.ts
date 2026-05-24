import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore } from '@/stores/auth-store'

describe('auth-store', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
  })

  it('starts unauthenticated', () => {
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.token).toBeNull()
    expect(state.role).toBeNull()
  })

  it('login sets token, role, and derived flags', () => {
    useAuthStore.getState().login('jwt-token-123', 'student')
    const state = useAuthStore.getState()
    expect(state.token).toBe('jwt-token-123')
    expect(state.role).toBe('student')
    expect(state.isAuthenticated).toBe(true)
    expect(state.isStudent).toBe(true)
    expect(state.isAdmin).toBe(false)
  })

  it('admin login sets isAdmin correctly', () => {
    useAuthStore.getState().login('admin-token', 'admin')
    const state = useAuthStore.getState()
    expect(state.isAdmin).toBe(true)
    expect(state.isStudent).toBe(false)
  })

  it('logout clears everything', () => {
    useAuthStore.getState().login('token', 'student')
    useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.token).toBeNull()
    expect(state.role).toBeNull()
    expect(state.isAuthenticated).toBe(false)
    expect(state.isStudent).toBe(false)
    expect(state.isAdmin).toBe(false)
    expect(state.user).toBeNull()
  })

  it('setUser updates user', () => {
    const user = { id: 1, email: 'test@iul.edu.lb', roles: ['student' as const], is_active: true, rfid_tag: null }
    useAuthStore.getState().setUser(user)
    expect(useAuthStore.getState().user).toEqual(user)
  })
})
