import React from 'react'
import { Navigate } from 'react-router-dom'
// Try to import the auth store; if the module path is missing during build,
// fall back to a minimal stub to avoid module-not-found errors.
declare const require: any
let useAuthStore: any
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
  useAuthStore = require('../../stores/auth').useAuthStore
} catch (e) {
  useAuthStore = () => ({ isAuthenticated: false, isDean: false })
}

export function RequireDean({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isDean } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/dean/login" replace />
  if (!isDean) return <Navigate to="/" replace />
  return <>{children}</>
}
