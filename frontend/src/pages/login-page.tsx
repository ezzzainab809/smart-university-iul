import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { login as apiLogin, selectRole as apiSelectRole } from '@/api/auth'
import { needsRoleSelection } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Building2,
  Landmark,
  Eye,
  EyeOff,
} from 'lucide-react'
import { USE_MOCK } from '@/lib/config'
import logo from '@/assets/iul/iul.png'
import heroImg from '@/assets/iul/home2.jpg'

type LoginRole = 'student' | 'admin' | 'professor' | 'department_head' | 'dean'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT = '#6d8fa3'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'

const ROLE_CONFIG: Record<
  LoginRole,
  {
    title: string
    subtitle: string
    icon: typeof GraduationCap
    mock: { email: string; password: string }
    redirect: string
  }
> = {
  student: {
    title: 'Student Portal',
    subtitle: 'Sign in to access your courses, schedule and AI assistant.',
    icon: GraduationCap,
    mock: { email: 'ahmad.raad@students.university.edu', password: 'student123' },
    redirect: '/student/chat',
  },
  admin: {
    title: 'Admin Portal',
    subtitle: 'Manage courses, schedules and analytics.',
    icon: ShieldCheck,
    mock: { email: 'admin@university.edu', password: 'admin123' },
    redirect: '/admin/dashboard',
  },
  professor: {
    title: 'Professor Portal',
    subtitle: 'Manage your courses, students and grade entry.',
    icon: BookOpen,
    mock: { email: 'ahmad.khalil@iul.edu.lb', password: 'prof123' },
    redirect: '/professor/assistant',
  },
  department_head: {
    title: 'Department Head Portal',
    subtitle: 'Oversee department faculty, courses and students.',
    icon: Building2,
    mock: { email: 'rabih.wazneh@iul.edu.lb', password: 'dh123' },
    redirect: '/hod/assistant',
  },
  dean: {
    title: 'Dean Portal',
    subtitle: 'Oversee faculty departments and leadership.',
    icon: Landmark,
    mock: { email: 'dean@iul.edu.lb', password: 'dean123' },
    redirect: '/dean/dashboard',
  },
}

interface LoginPageProps {
  role?: LoginRole
  /** @deprecated use `role="admin"` instead */
  isAdmin?: boolean
}

export default function LoginPage({ role, isAdmin }: LoginPageProps) {
  const variant: LoginRole = role ?? (isAdmin ? 'admin' : 'student')
  const config = ROLE_CONFIG[variant]
  const Icon = config.icon

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // When the user holds more than one role, /login returns a list of choices
  // instead of a token; we render a picker before issuing the final token.
  const [pendingPick, setPendingPick] = useState<{
    userId: number
    password: string
    availableRoles: LoginRole[]
  } | null>(null)
  const login = useAuthStore((s) => s.login)
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (USE_MOCK) {
        const normalizedEmail = email.trim().toLowerCase()
        const isStudentEmail =
          variant === 'student' && normalizedEmail.endsWith('@students.university.edu')
        const matchesConfig =
          normalizedEmail === config.mock.email.toLowerCase() &&
          password === config.mock.password
        const matchesStudent = isStudentEmail && password === 'student123'
        if (matchesConfig || matchesStudent) {
          login('mock-jwt-token', variant, [variant])
          navigate(config.redirect)
          return
        }
        throw new Error('Invalid mock credentials')
      }

      const data = await apiLogin(email, password)

      // Enforce portal-role match: a user logging in here MUST hold the role
      // this portal is for. Otherwise a student typing prof creds on /login
      // would silently be redirected to the student portal, etc.
      const portalRoleMismatch = (roles: string[]) => !roles.includes(variant)

      if (needsRoleSelection(data)) {
        if (portalRoleMismatch(data.available_roles)) {
          setError(`This account isn't a ${config.title.toLowerCase()} account. Please use the correct portal.`)
          return
        }
        // User has multiple roles AND one of them matches this portal —
        // auto-select that role (no picker; they came in through THIS door).
        const picked = await apiSelectRole(data.user_id, password, variant)
        login(picked.access_token, picked.role, picked.roles)
        navigate(config.redirect)
        return
      }

      if (portalRoleMismatch(data.roles)) {
        setError(`This account isn't a ${config.title.toLowerCase()} account. Please use the correct portal.`)
        return
      }
      login(data.access_token, data.role, data.roles)
      navigate(config.redirect)
    } catch {
      setError('Invalid email or password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePickRole = async (picked: LoginRole) => {
    if (!pendingPick) return
    setError('')
    setLoading(true)
    try {
      const data = await apiSelectRole(pendingPick.userId, pendingPick.password, picked)
      login(data.access_token, data.role, data.roles)
      setPendingPick(null)
      navigate(config.redirect)
    } catch {
      setError('Could not activate that role. Please sign in again.')
      setPendingPick(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2" style={{ backgroundColor: BG_CREAM }}>
      {/* ───── Left: brand panel (hidden on mobile) ───── */}
      <div className="relative hidden lg:flex flex-col overflow-hidden" style={{ backgroundColor: IUL_NAVY_DARK }}>
        <img
          src={heroImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${IUL_NAVY_DARK}e6 0%, ${IUL_NAVY}cc 60%, ${IUL_NAVY_DARK}e6 100%)`,
          }}
        />

        <div className="relative z-10 flex flex-col h-full p-12 text-white">
          {/* Header with logo */}
          <Link to="/" className="flex items-center gap-3 w-fit group">
            <div
              className="size-11 rounded-md flex items-center justify-center"
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_SAND}66` }}
            >
              <img src={logo} alt="IUL" className="h-8 object-contain" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-serif text-[15px] tracking-wide">Islamic University</span>
              <span className="text-[10px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL_SAND }}>
                of Lebanon
              </span>
            </div>
          </Link>

          {/* Main brand block */}
          <div className="flex-1 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px w-10" style={{ backgroundColor: IUL_SAND }} />
              <p className="text-[11px] tracking-[0.4em] uppercase font-semibold" style={{ color: IUL_SAND }}>
                {config.title}
              </p>
            </div>
            <h1 className="font-serif font-light leading-[1.1] mb-5" style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}>
              Welcome back
              <br />
              <span className="italic" style={{ color: IUL_SAND }}>to IUL</span>
            </h1>
            <p className="text-white/80 max-w-md leading-relaxed text-[15px]">
              {config.subtitle}
            </p>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
            <p className="text-xs text-white/50">
              © {new Date().getFullYear()} IUL. All rights reserved.
            </p>
            <Link
              to="/"
              className="text-xs tracking-wider uppercase font-semibold transition flex items-center gap-2"
              style={{ color: IUL_SAND }}
            >
              <ArrowLeft className="size-3.5" /> Back to Home
            </Link>
          </div>
        </div>
      </div>

      {/* ───── Right: form panel ───── */}
      <div className="relative flex items-center justify-center p-6 sm:p-12">
        {/* Mobile back-to-home */}
        <Link
          to="/"
          className="lg:hidden absolute top-6 left-6 flex items-center gap-2 text-xs font-semibold tracking-wide"
          style={{ color: IUL_NAVY }}
        >
          <ArrowLeft className="size-3.5" /> Back
        </Link>

        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <Link to="/" className="lg:hidden flex items-center gap-3 mb-8">
            <div
              className="size-11 rounded-md flex items-center justify-center"
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_ACCENT}66` }}
            >
              <img src={logo} alt="IUL" className="h-8 object-contain" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-serif text-[15px] tracking-wide" style={{ color: IUL_NAVY }}>
                Islamic University
              </span>
              <span className="text-[10px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL_ACCENT_DARK }}>
                of Lebanon
              </span>
            </div>
          </Link>

          {/* Role badge */}
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-6"
            style={{ backgroundColor: '#ffffff', border: `1px solid ${IUL_ACCENT}66` }}
          >
            <Icon className="size-3.5" style={{ color: IUL_ACCENT_DARK }} />
            <span className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ color: IUL_ACCENT_DARK }}>
              {config.title}
            </span>
          </div>

          {/* Headline */}
          <h2 className="font-serif mb-2" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: IUL_NAVY }}>
            Sign in to continue
          </h2>
          <p className="mb-8 text-[15px]" style={{ color: TEXT_BODY }}>
            Use your IUL credentials to access the {config.title.toLowerCase()}.
          </p>

          {/* Role picker (shown when the user holds more than one role) */}
          {pendingPick && (
            <div
              className="space-y-4 p-7 rounded-sm mb-6"
              style={{
                backgroundColor: '#ffffff',
                border: `1px solid ${BORDER}`,
                boxShadow: '0 4px 24px -8px rgba(47,61,77,0.08)',
              }}
            >
              <p className="text-[13px]" style={{ color: TEXT_BODY }}>
                You have more than one role. Choose which portal to enter:
              </p>
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="flex flex-col gap-2">
                {pendingPick.availableRoles.map((r) => {
                  const cfg = ROLE_CONFIG[r]
                  const RoleIcon = cfg?.icon ?? GraduationCap
                  return (
                    <Button
                      key={r}
                      type="button"
                      disabled={loading}
                      onClick={() => handlePickRole(r)}
                      variant="outline"
                      className="h-11 justify-start gap-3 text-[13px] font-semibold tracking-[0.05em] uppercase"
                    >
                      <RoleIcon className="size-4" />
                      Continue as {cfg?.title ?? r}
                    </Button>
                  )
                })}
              </div>
              <button
                type="button"
                className="text-[11px] font-semibold tracking-[0.15em] uppercase"
                style={{ color: TEXT_MUTED }}
                onClick={() => {
                  setPendingPick(null)
                  setError('')
                }}
              >
                ← Use a different account
              </button>
            </div>
          )}

          {/* Form card */}
          {!pendingPick && (
          <form
            onSubmit={handleSubmit}
            className="space-y-5 p-7 rounded-sm"
            style={{
              backgroundColor: '#ffffff',
              border: `1px solid ${BORDER}`,
              boxShadow: '0 4px 24px -8px rgba(47,61,77,0.08)',
            }}
          >
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <label
                htmlFor="email"
                className="text-[11px] tracking-[0.2em] uppercase font-semibold"
                style={{ color: IUL_NAVY }}
              >
                Email Address
              </label>
              <Input
                id={`email-${variant}`}
                name={`email-${variant}`}
                type="email"
                placeholder="you@iul.edu.lb"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="off"
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-[11px] tracking-[0.2em] uppercase font-semibold"
                  style={{ color: IUL_NAVY }}
                >
                  Password
                </label>
                <a
                  href="#"
                  className="text-[11px] font-semibold"
                  style={{ color: IUL_ACCENT_DARK }}
                >
                  Forgot?
                </a>
              </div>
              <div className="relative">
                <Input
                  id={`password-${variant}`}
                  name={`password-${variant}`}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center"
                  style={{ color: TEXT_MUTED }}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 font-semibold tracking-[0.15em] uppercase text-[12px] rounded-sm"
              style={{
                backgroundColor: IUL_NAVY,
                color: '#ffffff',
                boxShadow: `0 8px 24px -8px ${IUL_NAVY}88`,
              }}
            >
              {loading ? (
                'Signing in...'
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Sign In <ArrowRight className="size-3.5" />
                </span>
              )}
            </Button>

            {USE_MOCK && (
              <div
                className="mt-2 p-3 rounded-sm"
                style={{ backgroundColor: BG_CREAM, border: `1px dashed ${IUL_SAND}` }}
              >
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold mb-1" style={{ color: IUL_ACCENT_DARK }}>
                  Demo Credentials
                </p>
                <p className="text-xs font-mono" style={{ color: TEXT_BODY }}>
                  {config.mock.email}
                </p>
                <p className="text-xs font-mono" style={{ color: TEXT_BODY }}>
                  {config.mock.password}
                </p>
              </div>
            )}
          </form>
          )}

          {/* Other portals */}
          <p className="text-center text-xs mt-6" style={{ color: TEXT_MUTED }}>
            Looking for a different portal?{' '}
            <OtherPortalLinks currentRole={variant} />
          </p>
        </div>
      </div>
    </div>
  )
}

function OtherPortalLinks({ currentRole }: { currentRole: LoginRole }) {
  const links: { role: LoginRole; label: string; path: string }[] = [
    { role: 'student', label: 'Student', path: '/login' },
    { role: 'professor', label: 'Professor', path: '/professor/login' },
    { role: 'department_head', label: 'Department Head', path: '/hod/login' },
    { role: 'admin', label: 'Admin', path: '/admin/login' },
  ]
  const others = links.filter((l) => l.role !== currentRole)
  return (
    <>
      {others.map((l, i) => (
        <span key={l.role}>
          <Link
            to={l.path}
            className="font-semibold hover:underline"
            style={{ color: IUL_ACCENT_DARK }}
          >
            {l.label}
          </Link>
          {i < others.length - 1 && <span className="mx-1">·</span>}
        </span>
      ))}
    </>
  )
}
