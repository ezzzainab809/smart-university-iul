import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Calendar,
  CheckCircle2,
  CircleAlert,
  GraduationCap,
  Loader2,
  Lock,
  Plus,
  ClipboardList as SelectionIcon,
  Trash2,
  Users,
  BookOpen,
  Sparkles,
} from 'lucide-react'
import {
  useCurrentSemester,
  useEligibleCourses,
  useRegisterCart,
  useValidateCart,
} from '@/hooks/queries/use-registration-queries'
import type {
  CartValidationResult,
  EligibleCourse,
  RegistrationSection,
} from '@/types'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const SAND = 'var(--iul-sand)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const CARD_SOFT = 'var(--iul-bg-card-soft)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const RED = '#c0392b'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

interface CartEntry {
  course: EligibleCourse
  section: RegistrationSection
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}
function apiErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join('; ')
    }
  }
  if (err instanceof Error) return err.message
  return 'Something went wrong.'
}

export default function RegistrationPage() {
  const semesterQ = useCurrentSemester()
  const eligibleQ = useEligibleCourses()
  const validate = useValidateCart()
  const register = useRegisterCart()

  const [cart, setCart] = useState<CartEntry[]>([])
  const [registerResult, setRegisterResult] = useState<string | null>(null)
  const [registerError, setRegisterError] = useState<string | null>(null)

  const cartTotalCredits = useMemo(() => cart.reduce((s, c) => s + c.course.credits, 0), [cart])
  const cartSectionIds = useMemo(() => cart.map((c) => c.section.id), [cart])

  const addToCart = (course: EligibleCourse, section: RegistrationSection) => {
    if (cart.some((c) => c.section.id === section.id)) return
    if (cart.some((c) => c.course.course_id === course.course_id)) return
    setCart((prev) => [...prev, { course, section }])
    validate.reset()
  }
  const removeFromCart = (sectionId: number) => {
    setCart((prev) => prev.filter((c) => c.section.id !== sectionId))
    validate.reset()
  }
  const handleValidate = async () => {
    setRegisterResult(null)
    setRegisterError(null)
    try {
      await validate.mutateAsync(cartSectionIds)
    } catch (err) {
      setRegisterError(apiErrorMessage(err))
    }
  }
  const handleRegister = async () => {
    setRegisterResult(null)
    setRegisterError(null)
    try {
      const result = await register.mutateAsync(cartSectionIds)
      setRegisterResult(`Registered ${result.enrolled.length} course(s) — ${result.total_credits} credits.`)
      setCart([])
      validate.reset()
    } catch (err) {
      setRegisterError(apiErrorMessage(err))
    }
  }

  // ── Registration banner ──────────────────────────────────────────────────
  const renderBanner = () => {
    if (semesterQ.isLoading) return <Skeleton className="h-28 w-full rounded-2xl" />
    if (semesterQ.isError) {
      return <ErrorBox title="Registration unavailable" message={apiErrorMessage(semesterQ.error)} />
    }
    const sem = semesterQ.data
    if (!sem) return null
    const open = sem.registration_open_now
    return (
      <div
        className="relative rounded-2xl p-6 overflow-hidden text-white"
        style={{ background: `linear-gradient(135deg, ${NAVY_DARK}, ${NAVY} 55%, ${NAVY_SOFT})`, boxShadow: '0 18px 40px -20px rgba(31,42,56,0.6)' }}
      >
        {/* Gold top hairline + decorative rings */}
        <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
        <div className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full" style={{ border: `1px solid ${GOLD}33` }} />
        <div className="pointer-events-none absolute -bottom-20 right-20 size-44 rounded-full" style={{ border: '1px solid rgba(255,255,255,0.06)' }} />

        <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className="size-14 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)' }}
            >
              <Calendar className="size-6" style={{ color: SAND }} />
            </div>
            <div>
              <p className="text-[10px] tracking-[0.26em] uppercase font-semibold mb-1" style={{ color: GOLD }}>
                Registration Period
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl leading-none">{sem.name}</h2>
              <p className="text-sm text-white/70 mt-2">
                {formatDate(sem.start_date)} – {formatDate(sem.end_date)}
              </p>
              {sem.student_year_of_study != null && (
                <span
                  className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                  style={{ backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.16)', color: SAND }}
                >
                  <GraduationCap className="size-3.5" /> Year {sem.student_year_of_study}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            {open ? (
              <span
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide"
                style={{ backgroundColor: GREEN, color: '#fff' }}
              >
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full rounded-full bg-white/70 animate-ping" />
                  <span className="relative inline-flex size-2 rounded-full bg-white" />
                </span>
                Open now
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide"
                style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.85)' }}
              >
                <Lock className="size-3.5" /> Closed
              </span>
            )}
            <div className="text-[11px] text-white/55 sm:text-right leading-relaxed">
              <span className="uppercase tracking-[0.18em] font-semibold text-white/40">Window</span>
              <br />
              {formatDateTime(sem.registration_opens_at)}
              <br />
              – {formatDateTime(sem.registration_closes_at)}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const courses = eligibleQ.data ?? []
  const hasCourses = courses.length > 0
  const showWorkspace = !eligibleQ.isLoading && !eligibleQ.isError && hasCourses

  const EligibleLabel = ({ count }: { count?: number }) => (
    <div className="flex items-center justify-between mb-3">
      <h3 className="text-[10px] tracking-[0.26em] uppercase font-semibold" style={{ color: GOLD }}>
        Eligible Courses
      </h3>
      {count != null && count > 0 && (
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
          {count} available
        </span>
      )}
    </div>
  )

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div>
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Course Enrollment
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            <span className="italic" style={{ color: GOLD }}>Registration</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
            Pick courses from your degree plan to register for the current semester
          </p>
        </div>

        {renderBanner()}

        {showWorkspace ? (
          /* Two-column workspace — only when there are courses to register */
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
            <div>
              <EligibleLabel count={courses.length} />
              <div className="space-y-3">
                {courses.map((c) => (
                  <CourseCard key={c.course_id} course={c} cart={cart} onAdd={addToCart} />
                ))}
              </div>
            </div>

            <aside className="lg:sticky lg:top-4 lg:self-start">
              <CartPanel
                cart={cart}
                cartTotalCredits={cartTotalCredits}
                onRemove={removeFromCart}
                onValidate={handleValidate}
                onRegister={handleRegister}
                validating={validate.isPending}
                registering={register.isPending}
                validation={validate.data}
                registerResult={registerResult}
                registerError={registerError}
              />
            </aside>
          </div>
        ) : (
          /* Single-column state — loading / error / nothing to register */
          <div>
            <EligibleLabel />
            {eligibleQ.isLoading ? (
              <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}</div>
            ) : eligibleQ.isError ? (
              <ErrorBox message={apiErrorMessage(eligibleQ.error)} />
            ) : (
              <div
                className="flex flex-col items-center justify-center text-center rounded-2xl py-16 px-6"
                style={{ backgroundColor: CARD, border: `1px solid ${BORDER}` }}
              >
                <div className="size-16 rounded-2xl flex items-center justify-center mb-5" style={{ background: `linear-gradient(135deg, ${tint(GOLD, 18)}, ${CARD_SOFT})`, border: `1px solid ${BORDER}` }}>
                  <CheckCircle2 className="size-7" style={{ color: GREEN }} />
                </div>
                <p className="text-base font-serif" style={{ color: NAVY_DARK }}>You're all set for now</p>
                <p className="text-sm mt-2 max-w-md leading-relaxed" style={{ color: TEXT_MUTED }}>
                  There are no courses available to register this semester — either you've already passed
                  everything in your degree plan that's offered, or sections haven't opened yet.
                </p>
                <div className="flex items-center gap-3 mt-5 text-[11px] tracking-[0.18em] uppercase font-semibold" style={{ color: GOLD }}>
                  <span className="h-px w-8" style={{ backgroundColor: BORDER }} />
                  <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: GOLD }} />
                  <span className="h-px w-8" style={{ backgroundColor: BORDER }} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Inline themed alert boxes ──────────────────────────────────────────────
function ErrorBox({ title, message }: { title?: string; message: string }) {
  return (
    <div className="rounded-xl p-4" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 40)}` }}>
      <div className="flex items-start gap-2.5">
        <CircleAlert className="size-4 mt-0.5 flex-shrink-0" style={{ color: RED }} />
        <div className="text-sm" style={{ color: NAVY_DARK }}>
          {title && <p className="font-semibold">{title}</p>}
          <p style={{ color: TEXT_MUTED }}>{message}</p>
        </div>
      </div>
    </div>
  )
}

// ── Course card with its open sections ────────────────────────────────────
function CourseCard({
  course, cart, onAdd,
}: {
  course: EligibleCourse
  cart: CartEntry[]
  onAdd: (course: EligibleCourse, section: RegistrationSection) => void
}) {
  const courseInCart = cart.some((c) => c.course.course_id === course.course_id)
  return (
    <div
      className="rounded-xl overflow-hidden transition-shadow"
      style={{ backgroundColor: CARD, border: `1px solid ${courseInCart ? tint(GOLD, 55) : BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="size-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: tint(NAVY_SOFT, 12), color: NAVY_SOFT, border: `1px solid ${tint(NAVY_SOFT, 30)}` }}
            >
              <BookOpen className="size-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-mono text-sm font-bold" style={{ color: NAVY }}>{course.code}</span>
                <h3 className="font-serif text-base" style={{ color: NAVY_DARK }}>{course.name}</h3>
              </div>
              <p className="text-xs mt-1" style={{ color: TEXT_MUTED }}>
                {course.credits} credit{course.credits === 1 ? '' : 's'}
                {course.description ? ` · ${course.description}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            {course.course_year != null && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ color: NAVY_SOFT, backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}>
                Year {course.course_year}
              </span>
            )}
            {courseInCart && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>
                <CheckCircle2 className="size-3" /> Selected
              </span>
            )}
          </div>
        </div>

        <div className="h-px my-3.5" style={{ backgroundColor: BORDER }} />

        <div className="space-y-2">
          {course.sections.map((sec) => {
            const sectionInCart = cart.some((c) => c.section.id === sec.id)
            const full = sec.seats_left <= 0
            const disabled = sectionInCart || courseInCart || full
            return (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5"
                style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}
              >
                <div className="text-sm min-w-0">
                  <span className="font-semibold" style={{ color: NAVY_DARK }}>Sec {sec.section_code}</span>
                  {sec.instructor_name && <span style={{ color: TEXT_MUTED }}> · {sec.instructor_name}</span>}
                  <span className="inline-flex items-center gap-1 ml-2 text-xs" style={{ color: full ? RED : TEXT_MUTED }}>
                    <Users className="size-3.5" />{sec.enrolled_count}/{sec.capacity}
                  </span>
                </div>
                <button
                  disabled={disabled}
                  onClick={() => onAdd(course, sec)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 hover:shadow-md"
                  style={sectionInCart || full
                    ? { backgroundColor: CARD_SOFT, color: TEXT_MUTED, border: `1px solid ${BORDER}` }
                    : { background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
                >
                  {sectionInCart ? <CheckCircle2 className="size-3.5" /> : <Plus className="size-3.5" />}
                  {sectionInCart ? 'Added' : full ? 'Full' : 'Add'}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── Cart sidebar ──────────────────────────────────────────────────────────
function CartPanel({
  cart, cartTotalCredits, onRemove, onValidate, onRegister,
  validating, registering, validation, registerResult, registerError,
}: {
  cart: CartEntry[]
  cartTotalCredits: number
  onRemove: (sectionId: number) => void
  onValidate: () => void
  onRegister: () => void
  validating: boolean
  registering: boolean
  validation: CartValidationResult | undefined
  registerResult: string | null
  registerError: string | null
}) {
  return (
    <div
      className="relative rounded-2xl overflow-hidden"
      style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 8px 28px -18px rgba(31,42,56,0.3)' }}
    >
      <span className="absolute top-0 left-0 right-0 h-1" style={{ background: `linear-gradient(90deg, ${GOLD}, ${SAND})` }} />
      <div className="p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: tint(GOLD, 16), color: GOLD }}>
            <SelectionIcon className="size-4" />
          </div>
          <h3 className="font-serif text-lg" style={{ color: NAVY_DARK }}>Selected Courses</h3>
          <span className="ml-auto text-xs font-bold px-2.5 py-1 rounded-full" style={{ color: GOLD, backgroundColor: tint(GOLD, 16) }}>
            {cartTotalCredits} cr
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-col items-center text-center py-8">
            <div className="size-10 rounded-full flex items-center justify-center mb-2.5" style={{ backgroundColor: CARD_SOFT }}>
              <Sparkles className="size-4" style={{ color: NAVY_SOFT }} />
            </div>
            <p className="text-sm" style={{ color: TEXT_MUTED }}>No sections selected yet.</p>
            <p className="text-xs mt-0.5" style={{ color: TEXT_MUTED }}>Add courses from the list to begin.</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {cart.map(({ course, section }) => (
              <div
                key={section.id}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2"
                style={{ backgroundColor: CARD_SOFT, border: `1px solid ${BORDER}` }}
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold" style={{ color: NAVY }}>{course.code}</div>
                  <div className="truncate text-[11px]" style={{ color: TEXT_MUTED }}>
                    Sec {section.section_code} · {course.credits}cr
                  </div>
                </div>
                <button
                  onClick={() => onRemove(section.id)}
                  aria-label="Remove from selection"
                  className="size-7 rounded-md inline-flex items-center justify-center flex-shrink-0 transition-colors hover:bg-red-50"
                  style={{ color: RED }}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {validation && (
          validation.ok ? (
            <div className="rounded-lg p-3 flex items-start gap-2.5" style={{ backgroundColor: tint(GREEN, 10), border: `1px solid ${tint(GREEN, 40)}` }}>
              <CheckCircle2 className="size-4 mt-0.5 flex-shrink-0" style={{ color: GREEN }} />
              <p className="text-xs" style={{ color: NAVY_DARK }}>Looks good — {validation.total_credits} credits, no conflicts.</p>
            </div>
          ) : (
            <div className="rounded-lg p-3 flex items-start gap-2.5" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 40)}` }}>
              <CircleAlert className="size-4 mt-0.5 flex-shrink-0" style={{ color: RED }} />
              <ul className="list-disc pl-4 space-y-0.5 text-xs" style={{ color: NAVY_DARK }}>
                {validation.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )
        )}

        {registerResult && (
          <div className="rounded-lg p-3 flex items-start gap-2.5" style={{ backgroundColor: tint(GREEN, 10), border: `1px solid ${tint(GREEN, 40)}` }}>
            <CheckCircle2 className="size-4 mt-0.5 flex-shrink-0" style={{ color: GREEN }} />
            <p className="text-xs" style={{ color: NAVY_DARK }}>{registerResult}</p>
          </div>
        )}
        {registerError && (
          <div className="rounded-lg p-3 flex items-start gap-2.5" style={{ backgroundColor: tint(RED, 8), border: `1px solid ${tint(RED, 40)}` }}>
            <CircleAlert className="size-4 mt-0.5 flex-shrink-0" style={{ color: RED }} />
            <p className="text-xs" style={{ color: NAVY_DARK }}>{registerError}</p>
          </div>
        )}

        <div className="h-px" style={{ backgroundColor: BORDER }} />

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={cart.length === 0 || validating || registering}
            onClick={onValidate}
            className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg text-[13px] font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: CARD, color: NAVY_DARK, border: `1px solid ${BORDER}` }}
          >
            {validating && <Loader2 className="size-3.5 animate-spin" />}
            Validate
          </button>
          <button
            disabled={cart.length === 0 || registering}
            onClick={onRegister}
            className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg text-[13px] font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-md"
            style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})`, color: '#fff' }}
          >
            {registering && <Loader2 className="size-3.5 animate-spin" />}
            Register
          </button>
        </div>
      </div>
    </div>
  )
}
