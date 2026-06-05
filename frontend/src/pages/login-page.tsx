import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/auth-store'
import { login as apiLogin, selectRole as apiSelectRole } from '@/api/auth'
import { needsRoleSelection } from '@/types'
import { defaultPathForRoles, ROLE_PRIORITY, type Role } from '@/routes.config'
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
  Mail,
  Lock,
  Sparkles,
  ShieldCheck as ShieldIcon,
} from 'lucide-react'
import { USE_MOCK } from '@/lib/config'
import logo from '@/assets/iul/iul.png'
import heroImg from '@/assets/iul/campus-hero.jpg'

type LoginRole = 'student' | 'admin' | 'professor' | 'department_head' | 'dean'

const IUL_NAVY = '#2f3d4d'
const IUL_NAVY_DARK = '#1f2a38'
const IUL_ACCENT_DARK = '#4d6b80'
const IUL_SAND = '#dbd0be'
const IUL_GOLD = '#b8946c'
const IUL_GOLD_DARK = '#9a7a55'
const BG_CREAM = '#f0ead9'
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'
const BORDER_WARM = '#e5dcc6'

const ROLE_CONFIG: Record<
  LoginRole,
  {
    title: string
    subtitle: string
    icon: typeof GraduationCap
    mock: { email: string; password: string }
    redirect: string
    highlights: string[]
  }
> = {
  student: {
    title: 'Student Portal',
    subtitle: 'Sign in to access your courses, schedule and AI assistant.',
    icon: GraduationCap,
    mock: { email: 'ahmad.raad@students.university.edu', password: 'student123' },
    redirect: '/chat',
    highlights: ['Course registration & grades', 'Personal class schedule', 'AI academic assistant'],
  },
  admin: {
    title: 'Admin Portal',
    subtitle: 'Manage courses, schedules and analytics.',
    icon: ShieldCheck,
    mock: { email: 'admin@university.edu', password: 'admin123' },
    redirect: '/dashboard',
    highlights: ['University-wide analytics', 'Course & schedule management', 'Role & access control'],
  },
  professor: {
    title: 'Professor Portal',
    subtitle: 'Manage your courses, students and grade entry.',
    icon: BookOpen,
    mock: { email: 'ahmad.khalil@iul.edu.lb', password: 'prof123' },
    redirect: '/assistant',
    highlights: ['Course & student rosters', 'Attendance, exams & grading', 'AI teaching assistant'],
  },
  department_head: {
    title: 'Department Head Portal',
    subtitle: 'Oversee department faculty, courses and students.',
    icon: Building2,
    mock: { email: 'rabih.wazneh@iul.edu.lb', password: 'dh123' },
    redirect: '/assistant',
    highlights: ['Department faculty oversight', 'Audience-scoped announcements', 'AI department assistant'],
  },
  dean: {
    title: 'Dean Portal',
    subtitle: 'Oversee faculty departments and leadership.',
    icon: Landmark,
    mock: { email: 'dean@iul.edu.lb', password: 'dean123' },
    redirect: '/dashboard',
    highlights: ['Faculty-wide department view', 'Strategic announcements', 'AI executive assistant'],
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
          navigate(defaultPathForRoles([variant]))
          return
        }
        throw new Error('Invalid mock credentials')
      }

      const data = await apiLogin(email, password)

      // Single sign-in: any valid account logs in. A multi-role user gets a
      // token for their highest-priority role but we store ALL their roles, so
      // the portal shows the UNION of every feature (e.g. HoD + Professor).
      if (needsRoleSelection(data)) {
        const avail = data.available_roles as LoginRole[]
        const primary = (ROLE_PRIORITY.find((r) => (avail as string[]).includes(r)) ?? avail[0]) as LoginRole
        const picked = await apiSelectRole(data.user_id, password, primary)
        login(picked.access_token, picked.role, avail)
        navigate(defaultPathForRoles(avail as Role[]))
        return
      }

      login(data.access_token, data.role, data.roles)
      navigate(defaultPathForRoles(data.roles as Role[]))
    } catch {
      setError('Invalid email or password. Please try again.')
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
          className="absolute inset-0 w-full h-full object-cover opacity-90"
        />
        {/* Navy wash — strong on the left (keeps the headline readable), light on the right so the architecture shows */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(110deg, ${IUL_NAVY_DARK}f2 0%, ${IUL_NAVY_DARK}d4 32%, ${IUL_NAVY}99 60%, ${IUL_NAVY}40 100%)`,
          }}
        />
        {/* Subtle bottom-to-top navy lift for the footer row */}
        <div
          className="absolute inset-x-0 bottom-0 h-1/3"
          style={{ background: `linear-gradient(to top, ${IUL_NAVY_DARK}cc, transparent)` }}
        />
        {/* Decorative gold rings */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full"
          style={{ border: `1px solid ${IUL_GOLD}33` }}
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full"
          style={{ border: `1px solid ${IUL_SAND}1f` }}
        />
        {/* Gold top hairline */}
        <span
          className="absolute top-0 left-0 right-0 h-0.5 z-10"
          style={{ background: `linear-gradient(90deg, transparent, ${IUL_GOLD}, transparent)` }}
        />

        <div className="relative z-10 flex flex-col h-full p-12 text-white">
          {/* Header with logo */}
          <Link to="/" className="flex items-center gap-3 w-fit group">
            <div
              className="size-11 rounded-md flex items-center justify-center transition-shadow group-hover:shadow-lg"
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_GOLD}66` }}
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
            {/* Portal badge — crest tile + pill */}
            <div className="flex items-center gap-3 mb-7">
              <div
                className="relative inline-flex size-12 rounded-2xl items-center justify-center"
                style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})`, boxShadow: '0 12px 30px -8px rgba(0,0,0,0.5)' }}
              >
                <Icon className="size-5" style={{ color: IUL_SAND }} />
                <span
                  className="absolute -bottom-1 -right-1 size-5 rounded-full flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${IUL_GOLD}, ${IUL_GOLD_DARK})`, border: `2px solid ${IUL_NAVY_DARK}` }}
                >
                  <Sparkles className="size-2.5" style={{ color: '#fff' }} />
                </span>
              </div>
              <span
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] tracking-[0.28em] uppercase font-semibold"
                style={{ color: IUL_SAND, backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)' }}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: IUL_GOLD }} />
                University Portal
              </span>
            </div>

            <h1 className="font-serif font-light leading-[1.1] mb-5" style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}>
              Welcome back
              <br />
              <span className="italic" style={{ color: IUL_GOLD }}>to IUL</span>
            </h1>

            {/* Gold diamond rule */}
            <div className="flex items-center gap-3 mb-5">
              <span className="h-px w-10" style={{ backgroundColor: 'rgba(255,255,255,0.25)' }} />
              <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
              <span className="h-px w-10" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />
            </div>

            <p className="text-white/80 max-w-md leading-relaxed text-[15px] mb-8">
              {config.subtitle}
            </p>

            {/* Highlights */}
            <ul className="space-y-3 max-w-md">
              {config.highlights.map((h) => (
                <li key={h} className="flex items-center gap-3 text-[14px] text-white/85">
                  <span
                    className="size-5 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: 'rgba(184,148,108,0.18)', border: `1px solid ${IUL_GOLD}66` }}
                  >
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: IUL_GOLD }} />
                  </span>
                  {h}
                </li>
              ))}
            </ul>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
            <p className="text-xs text-white/50">
              © {new Date().getFullYear()} IUL. All rights reserved.
            </p>
            <Link
              to="/"
              className="group text-xs tracking-wider uppercase font-semibold transition flex items-center gap-2"
              style={{ color: IUL_SAND }}
            >
              <ArrowLeft className="size-3.5 group-hover:-translate-x-0.5 transition-transform" /> Back to Home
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
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_GOLD}66` }}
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
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-6"
            style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER_WARM}`, boxShadow: '0 1px 2px rgba(47,61,77,0.04)' }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: IUL_GOLD }} />
            <Icon className="size-3.5" style={{ color: IUL_GOLD_DARK }} />
            <span className="text-[11px] tracking-[0.22em] uppercase font-semibold" style={{ color: IUL_GOLD_DARK }}>
              University Portal
            </span>
          </div>

          {/* Headline */}
          <h2
            className="font-serif font-light mb-2 leading-[1.1]"
            style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', color: IUL_NAVY, letterSpacing: '-0.01em' }}
          >
            Sign in to <span className="italic" style={{ color: IUL_GOLD }}>continue</span>
          </h2>
          <p className="mb-8 text-[15px]" style={{ color: TEXT_BODY }}>
            Use your IUL credentials — your dashboard adapts to your role.
          </p>

          {/* Form card */}
          <form
            onSubmit={handleSubmit}
            className="relative space-y-5 p-7 sm:p-8 rounded-2xl overflow-hidden"
            style={{
              backgroundColor: '#ffffff',
              border: `1px solid ${BORDER_WARM}`,
              boxShadow: '0 24px 60px -28px rgba(47,61,77,0.35), 0 2px 8px -4px rgba(47,61,77,0.06)',
            }}
          >
            {/* Gold top accent */}
            <span
              className="absolute top-0 left-0 right-0 h-1"
              style={{ background: `linear-gradient(90deg, ${IUL_GOLD}, ${IUL_SAND})` }}
            />

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <label
                htmlFor={`email-${variant}`}
                className="text-[11px] tracking-[0.2em] uppercase font-semibold"
                style={{ color: IUL_NAVY }}
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: TEXT_MUTED }} />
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
                  className="h-11 pl-10"
                  style={{ borderColor: BORDER }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = IUL_GOLD; e.currentTarget.style.boxShadow = `0 0 0 3px ${IUL_GOLD}22` }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.boxShadow = 'none' }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`password-${variant}`}
                  className="text-[11px] tracking-[0.2em] uppercase font-semibold"
                  style={{ color: IUL_NAVY }}
                >
                  Password
                </label>
                <a
                  href="#"
                  className="text-[11px] font-semibold hover:underline"
                  style={{ color: IUL_GOLD_DARK }}
                >
                  Forgot?
                </a>
              </div>
              <div className="relative">
                <Lock className="size-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: TEXT_MUTED }} />
                <Input
                  id={`password-${variant}`}
                  name={`password-${variant}`}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  className="h-11 pl-10 pr-10"
                  style={{ borderColor: BORDER }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = IUL_GOLD; e.currentTarget.style.boxShadow = `0 0 0 3px ${IUL_GOLD}22` }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.boxShadow = 'none' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 flex items-center transition-colors hover:text-[#4d6b80]"
                  style={{ color: TEXT_MUTED }}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="group w-full h-12 font-semibold tracking-[0.15em] uppercase text-[12px] rounded-xl transition-all hover:-translate-y-0.5 disabled:hover:translate-y-0"
              style={{
                background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})`,
                color: '#ffffff',
                boxShadow: `0 12px 28px -10px ${IUL_NAVY}`,
              }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="size-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Signing in…
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  Sign In <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              )}
            </Button>

            {/* Security note */}
            <div className="flex items-center justify-center gap-1.5 text-[11px]" style={{ color: TEXT_MUTED }}>
              <ShieldIcon className="size-3.5" style={{ color: IUL_GOLD_DARK }} />
              Secured with university single sign-on
            </div>

            {USE_MOCK && (
              <div
                className="mt-1 p-3.5 rounded-xl"
                style={{ backgroundColor: BG_CREAM, border: `1px dashed ${IUL_GOLD}88` }}
              >
                <p className="text-[10px] tracking-[0.25em] uppercase font-semibold mb-1.5" style={{ color: IUL_GOLD_DARK }}>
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
        </div>
      </div>
    </div>
  )
}
