import { Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { ThemeProvider } from '@/components/theme-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { queryClient } from '@/lib/query-client'
import { useAuthStore } from '@/stores/auth-store'
import PortalLayout from '@/components/layout/portal-layout'
import {
  routes, resolveRoute, defaultPathForRoles, type Role,
} from '@/routes.config'

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-full min-h-screen">
      <div className="animate-spin size-8 border-2 border-primary border-t-transparent rounded-full" />
    </div>
  )
}

// ─── Guards ──────────────────────────────────────────────────────────────────

/** Gate the whole authenticated portal. Sends anonymous users to /login. */
function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />
  return <>{children}</>
}

/**
 * Resolve which component to render for a role-agnostic path given the user's
 * roles. Multi-role users reach the union of pages; when two roles map the same
 * path to different components, the highest-priority role wins (resolveRoute).
 */
function RoleRoute({ path }: { path: string }) {
  const roles = useAuthStore((s) => s.roles) as Role[]
  const match = resolveRoute(path, roles)
  if (!match) return <Navigate to={defaultPathForRoles(roles)} replace />
  const Component = match.component
  return <Component />
}

export default function App() {
  // Unique authenticated paths (the registry has one entry per role; collapse
  // them so React Router gets a single <Route> per path).
  const authedPaths = Array.from(
    new Set(routes.filter((r) => !r.public).map((r) => r.path)),
  )

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public routes (home, faculty pages, login) */}
                {routes
                  .filter((r) => r.public)
                  .map((r) => {
                    const Component = r.component
                    return <Route key={r.path} path={r.path} element={<Component />} />
                  })}

                {/* Authenticated portal — one shell, role-aware sidebar + pages */}
                <Route element={<RequireAuth><PortalLayout /></RequireAuth>}>
                  {authedPaths.map((path) => (
                    <Route key={path} path={path} element={<RoleRoute path={path} />} />
                  ))}
                </Route>

                {/* Catch-all */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
