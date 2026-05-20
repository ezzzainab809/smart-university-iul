import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'

export function RequireStudent({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isStudent } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />
  if (!isStudent) return <Navigate to="/" replace />
  return <>{children}</>
}

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) return <Navigate to="/admin/login" state={{ from: location }} replace />
  if (!isAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}

export function RequireProfessor({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isProfessor } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) return <Navigate to="/professor/login" state={{ from: location }} replace />
  if (!isProfessor) return <Navigate to="/" replace />
  return <>{children}</>
}
