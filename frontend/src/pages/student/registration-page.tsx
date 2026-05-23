import { useMemo, useState } from 'react'
import { isAxiosError } from 'axios'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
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

interface CartEntry {
  course: EligibleCourse
  section: RegistrationSection
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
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

  const cartTotalCredits = useMemo(
    () => cart.reduce((s, c) => s + c.course.credits, 0),
    [cart],
  )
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
      setRegisterResult(
        `Registered ${result.enrolled.length} course(s) — ${result.total_credits} credits.`,
      )
      setCart([])
      validate.reset()
    } catch (err) {
      setRegisterError(apiErrorMessage(err))
    }
  }

  // ── Current-semester banner ─────────────────────────────────────────────
  const renderBanner = () => {
    if (semesterQ.isLoading) {
      return <Skeleton className="h-20 w-full" />
    }
    if (semesterQ.isError) {
      return (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertTitle>Registration unavailable</AlertTitle>
          <AlertDescription>{apiErrorMessage(semesterQ.error)}</AlertDescription>
        </Alert>
      )
    }
    const sem = semesterQ.data
    if (!sem) return null
    const open = sem.registration_open_now
    return (
      <Card className="border-l-4 border-l-primary">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="size-4" />
                <span>Registration period</span>
              </div>
              <h2 className="text-xl font-semibold mt-0.5">{sem.name}</h2>
              <div className="text-sm text-muted-foreground mt-1">
                {formatDate(sem.start_date)} – {formatDate(sem.end_date)}
              </div>
              {sem.student_year_of_study != null && (
                <Badge variant="secondary" className="mt-2 gap-1.5">
                  <GraduationCap className="size-3.5" />
                  Year {sem.student_year_of_study}
                </Badge>
              )}
            </div>
            <div className="text-right text-sm">
              {open ? (
                <Badge className="gap-1.5">
                  <CheckCircle2 className="size-3.5" /> Open now
                </Badge>
              ) : (
                <Badge variant="secondary" className="gap-1.5">
                  <Lock className="size-3.5" /> Closed
                </Badge>
              )}
              <div className="text-muted-foreground mt-1.5">
                Window: {formatDateTime(sem.registration_opens_at)}
                <br />
                – {formatDateTime(sem.registration_closes_at)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // ── Eligible courses list ──────────────────────────────────────────────
  const renderEligibleList = () => {
    if (eligibleQ.isLoading) {
      return (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      )
    }
    if (eligibleQ.isError) {
      return (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertDescription>{apiErrorMessage(eligibleQ.error)}</AlertDescription>
        </Alert>
      )
    }
    const courses = eligibleQ.data ?? []
    if (courses.length === 0) {
      return (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            <p className="font-medium text-foreground">No eligible courses</p>
            <p className="text-sm mt-1">
              Either you've already passed everything in your degree plan that's
              offered this semester, or no sections have been opened yet.
            </p>
          </CardContent>
        </Card>
      )
    }
    return (
      <div className="space-y-3">
        {courses.map((c) => (
          <CourseCard
            key={c.course_id}
            course={c}
            cart={cart}
            onAdd={addToCart}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Registration</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Pick courses from your degree plan to register for the current semester
          </p>
        </div>

        {renderBanner()}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground mb-3">
              ELIGIBLE COURSES
            </h3>
            {renderEligibleList()}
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
      </div>
    </div>
  )
}

// ── Course card with its open sections ────────────────────────────────────

function CourseCard({
  course,
  cart,
  onAdd,
}: {
  course: EligibleCourse
  cart: CartEntry[]
  onAdd: (course: EligibleCourse, section: RegistrationSection) => void
}) {
  const courseInCart = cart.some((c) => c.course.course_id === course.course_id)

  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-sm font-semibold">
                {course.code}
              </span>
              <h3 className="font-medium">{course.name}</h3>
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {course.credits} credit{course.credits === 1 ? '' : 's'}
              {course.description ? ` · ${course.description}` : ''}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {course.course_year != null && (
              <Badge variant="outline" className="text-[10px]">
                Year {course.course_year}
              </Badge>
            )}
            {courseInCart && (
              <Badge variant="secondary" className="gap-1.5">
                <SelectionIcon className="size-3.5" /> Selected
              </Badge>
            )}
          </div>
        </div>

        <Separator className="my-3" />

        <div className="space-y-2">
          {course.sections.map((sec) => {
            const sectionInCart = cart.some((c) => c.section.id === sec.id)
            const full = sec.seats_left <= 0
            return (
              <div
                key={sec.id}
                className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2"
              >
                <div className="text-sm">
                  <span className="font-semibold">Sec {sec.section_code}</span>
                  {sec.instructor_name && (
                    <span className="text-muted-foreground">
                      {' · '}
                      {sec.instructor_name}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 ml-2 text-muted-foreground">
                    <Users className="size-3.5" />
                    {sec.enrolled_count}/{sec.capacity}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant={sectionInCart ? 'secondary' : 'default'}
                  disabled={sectionInCart || courseInCart || full}
                  onClick={() => onAdd(course, sec)}
                  className="gap-1.5"
                >
                  <Plus className="size-3.5" />
                  {sectionInCart ? 'Added' : full ? 'Full' : 'Add'}
                </Button>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Cart sidebar ──────────────────────────────────────────────────────────

function CartPanel({
  cart,
  cartTotalCredits,
  onRemove,
  onValidate,
  onRegister,
  validating,
  registering,
  validation,
  registerResult,
  registerError,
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
    <Card>
      <CardContent className="pt-4 pb-4 space-y-3">
        <div className="flex items-center gap-2">
          <SelectionIcon className="size-4" />
          <h3 className="font-semibold">Selected Courses</h3>
          <Badge variant="secondary" className="ml-auto">
            {cartTotalCredits} cr
          </Badge>
        </div>

        {cart.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No sections selected.
          </p>
        ) : (
          <div className="space-y-1.5">
            {cart.map(({ course, section }) => (
              <div
                key={section.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs">{course.code}</div>
                  <div className="truncate text-muted-foreground">
                    Sec {section.section_code} · {course.credits}cr
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 shrink-0"
                  onClick={() => onRemove(section.id)}
                  aria-label="Remove from selection"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {validation && (
          <Alert
            variant={validation.ok ? 'default' : 'destructive'}
            className="py-2"
          >
            {validation.ok ? (
              <>
                <CheckCircle2 className="size-4" />
                <AlertDescription>
                  Looks good — {validation.total_credits} credits, no conflicts.
                </AlertDescription>
              </>
            ) : (
              <>
                <CircleAlert className="size-4" />
                <AlertDescription>
                  <ul className="list-disc pl-4 space-y-0.5 text-sm">
                    {validation.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </>
            )}
          </Alert>
        )}

        {registerResult && (
          <Alert className="py-2">
            <CheckCircle2 className="size-4" />
            <AlertDescription>{registerResult}</AlertDescription>
          </Alert>
        )}

        {registerError && (
          <Alert variant="destructive" className="py-2">
            <CircleAlert className="size-4" />
            <AlertDescription>{registerError}</AlertDescription>
          </Alert>
        )}

        <Separator />

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            disabled={cart.length === 0 || validating || registering}
            onClick={onValidate}
            className="gap-1.5"
          >
            {validating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : null}
            Validate
          </Button>
          <Button
            disabled={cart.length === 0 || registering}
            onClick={onRegister}
            className="gap-1.5"
          >
            {registering ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : null}
            Register
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
