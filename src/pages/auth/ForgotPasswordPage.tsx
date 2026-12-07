import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight, MailCheck } from 'lucide-react'
import { AuthError, AuthAvailabilityNotice, AuthShell } from '../../components/auth/AuthShell'
import { AuthField, authInputClassName } from '../../components/auth/AuthField'
import { Button } from '../../components/common/Button'
import { getAuthErrorMessage, useAuth } from '../../contexts/AuthContext'

export function ForgotPasswordPage() {
  const location = useLocation()
  const { resetPassword, isConfigured, status, error: providerError, clearError } = useAuth()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    clearError()
    setEmailError(undefined)
    setSent(false)

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter a valid email address.')
      return
    }

    setIsSubmitting(true)
    try {
      await resetPassword(email.trim())
      setSent(true)
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError, 'Unable to request a password reset. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const busy = isSubmitting || status === 'loading'

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password."
      description="Enter the email address associated with your account and we’ll send reset instructions."
      footer={
        <Link to="/login" state={location.state} className="mx-auto inline-flex items-center gap-2 text-sm font-semibold text-muted-rose hover:underline">
          <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
        </Link>
      }
    >
      <AuthAvailabilityNotice isConfigured={isConfigured} />
      {sent ? (
        <div role="status" className="mb-5 flex gap-3 rounded-xl border border-emerald-800/20 bg-emerald-50 px-4 py-4 text-sm leading-6 text-emerald-950">
          <MailCheck size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>If an account matches this email, password reset instructions have been sent.</p>
        </div>
      ) : null}
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField id="reset-email" label="Email address" error={emailError}>
          <input
            id="reset-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'reset-email-error' : undefined}
            placeholder="you@example.com"
            required
            className={authInputClassName(Boolean(emailError))}
          />
        </AuthField>
        <AuthError message={error ?? providerError} />
        <Button type="submit" disabled={busy} className="w-full gap-2 disabled:cursor-not-allowed disabled:opacity-55">
          {isSubmitting ? 'Sending…' : 'Send reset instructions'}
          {!isSubmitting ? <ArrowRight size={16} aria-hidden="true" /> : null}
        </Button>
      </form>
    </AuthShell>
  )
}
