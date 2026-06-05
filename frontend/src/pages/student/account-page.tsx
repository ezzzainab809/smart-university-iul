import { useState } from 'react'
import { useChangePassword } from '@/hooks/queries/use_account_queries'
import { isAxiosError } from 'axios'
import { Eye, EyeOff, CheckCircle2, AlertCircle, KeyRound, Loader2 } from 'lucide-react'

const C = {
  bgPage: 'var(--iul-bg-page)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  gold: 'var(--iul-gold)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
  success: '#3a7a4f',
  successSoft: '#e3f2e8',
  danger: '#c0392b',
  dangerSoft: '#fde8e5',
} as const
// Score the password into 5 levels and pick a colour for the meter.
// Levels are: 0 empty, 1 too short / missing types, 2 fair, 3 good, 4 strong.
type Strength = { level: 0 | 1 | 2 | 3 | 4; label: string; color: string; valid: boolean }

function scorePassword(p: string): Strength {
  if (p.length === 0) return { level: 0, label: '', color: '#e0d4b8', valid: false }
  if (p.length < 8) return { level: 1, label: 'Too short (need 8+)', color: '#c0392b', valid: false }

  const hasLower = /[a-z]/.test(p)
  const hasUpper = /[A-Z]/.test(p)
  const hasDigit = /\d/.test(p)
  const hasSymbol = /[^A-Za-z0-9]/.test(p)

  // Tell the user exactly what's missing — same order as the backend.
  if (!hasLower)  return { level: 1, label: 'Add a lowercase letter', color: '#c0392b', valid: false }
  if (!hasUpper)  return { level: 1, label: 'Add an uppercase letter', color: '#c0392b', valid: false }
  if (!hasDigit)  return { level: 2, label: 'Add a number', color: '#b8946c', valid: false }
  if (!hasSymbol) return { level: 2, label: 'Add a special character', color: '#b8946c', valid: false }

  // All required boxes ticked — now grade the quality.
  if (p.length >= 14) return { level: 4, label: 'Strong', color: '#1a5a2f', valid: true }
  if (p.length >= 11) return { level: 3, label: 'Good',   color: '#3a7a4f', valid: true }
  return                     { level: 3, label: 'Acceptable', color: '#3a7a4f', valid: true }
}


function apiError(err: unknown): string {
  if (isAxiosError(err)) {
    const d = err.response?.data?.detail
    if (typeof d === 'string') return d
    return err.message
  }
  return err instanceof Error ? err.message : 'Something went wrong.'
}

export default function StudentAccountPage() {
  const change = useChangePassword()

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  const strength = scorePassword(next)
const matches = next.length > 0 && next === confirm
const canSubmit = current && strength.valid && matches && !change.isPending


  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null); setOk(false)
    if (!strength.valid) { setErr('New password must be at least 8 characters.'); return }
    if (!matches) { setErr('New password and confirmation do not match.'); return }
    try {
      await change.mutateAsync({ current_password: current, new_password: next })
      setOk(true)
      setCurrent(''); setNext(''); setConfirm('')
    } catch (e) {
      setErr(apiError(e))
    }
  }

  return (
    <div className="min-h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="max-w-2xl mx-auto px-6 py-10">
        {/* Hero */}
        <header className="mb-8">
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: C.gold }}>
            Account · Security
          </p>
          <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.5rem)', lineHeight: 1.1, color: C.navyDark }}>
            Change Password
          </h1>
          <p className="text-sm" style={{ color: C.textBody }}>
            Pick a strong password you don't reuse anywhere else.
          </p>
        </header>

        {/* Card */}
        <form
          onSubmit={onSubmit}
          className="rounded-2xl p-6 space-y-5"
          style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 4px 18px -8px rgba(31,42,56,0.08)' }}
        >
          {/* Icon header */}
          <div className="flex items-center gap-3 pb-4" style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
            <div
              className="size-10 rounded-xl flex items-center justify-center"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
            >
              <KeyRound className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: C.navyDark }}>Update your password</p>
              <p className="text-xs" style={{ color: C.textMuted }}>You'll stay signed in on this device.</p>
            </div>
          </div>

          <Field label="Current password">
            <PasswordInput
              value={current}
              onChange={setCurrent}
              show={showCurrent}
              onToggle={() => setShowCurrent(s => !s)}
              placeholder="Enter your current password"
            />
          </Field>

         <Field label="New password">
  <PasswordInput
    value={next}
    onChange={setNext}
    show={showNext}
    onToggle={() => setShowNext(s => !s)}
    placeholder="8+ chars, letters and numbers"
  />
  {next.length > 0 && <StrengthMeter strength={strength} />}
</Field>


          <Field label="Confirm new password">
            <PasswordInput
              value={confirm}
              onChange={setConfirm}
              show={showNext}
              onToggle={() => setShowNext(s => !s)}
              placeholder="Re-enter the new password"
            />
            {confirm.length > 0 && !matches && (
              <p className="mt-2 text-[11px]" style={{ color: C.danger }}>
                Doesn't match the new password yet.
              </p>
            )}
          </Field>

          {err && (
            <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: C.dangerSoft, color: C.danger, border: '1px solid rgba(192,57,43,0.2)' }}>
              <AlertCircle className="size-4 flex-shrink-0 mt-0.5" /><span>{err}</span>
            </div>
          )}
          {ok && (
            <div className="flex items-start gap-2 p-3 rounded-lg text-xs" style={{ backgroundColor: C.successSoft, color: C.success, border: '1px solid rgba(58,122,79,0.2)' }}>
              <CheckCircle2 className="size-4 flex-shrink-0 mt-0.5" /><span>Password updated. Your next sign-in will use the new password.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 text-white transition-all hover:shadow-md disabled:opacity-50"
            style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}
          >
            {change.isPending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            {change.isPending ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[10px] tracking-[0.22em] uppercase font-semibold block mb-1.5" style={{ color: C.gold }}>
        {label}
      </label>
      {children}
    </div>
  )
}

function PasswordInput({
  value, onChange, show, onToggle, placeholder,
}: { value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; placeholder: string }) {
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        className="w-full h-11 pl-3 pr-10 rounded-lg border text-sm"
        style={{ borderColor: C.border, color: C.navyDark }}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-black/[0.04]"
        style={{ color: C.textMuted }}
        tabIndex={-1}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
function StrengthMeter({ strength }: { strength: Strength }) {
  // 4 segments; each lights up if its index < strength.level.
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-colors duration-200"
            style={{
              backgroundColor: strength.level >= i ? strength.color : C.borderSoft,
            }}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-medium" style={{ color: strength.valid ? strength.color : C.danger }}>
        {strength.label}
      </p>
    </div>
  )
}
