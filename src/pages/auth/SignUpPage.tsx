import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { AuthError, AuthAvailabilityNotice, AuthShell } from '../../components/auth/AuthShell'
import { AuthField, authInputClassName } from '../../components/auth/AuthField'
import { PasswordField } from '../../components/auth/PasswordField'
import { Button } from '../../components/common/Button'
import { getAuthErrorMessage, useAuth } from '../../contexts/AuthContext'
import { getSafeReturnPath } from '../../features/auth/returnPath'

type SignUpErrors = {
  fullName?: string
  email?: string
  password?: string
  confirmPassword?: string
}

export function SignUpPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { register, isConfigured, status, error: providerError, clearError } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<SignUpErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setError(null)
    clearError()

    const nextErrors: SignUpErrors = {}
    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter your name (at least 2 characters).'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (password.length < 8) {
      nextErrors.password = 'Use at least 8 characters.'
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password })
      navigate(getSafeReturnPath(location.state), { replace: true })
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError, 'Unable to create an account. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const busy = isSubmitting || status === 'loading'

  return (
    <AuthShell
      eyebrow="A warm welcome"
      title="Create your account."
      description="Keep your home-visit requests and profile together in one quiet, convenient place."
      footer={
        <p className="text-center text-sm text-espresso/65">
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="font-semibold text-muted-rose hover:underline">Sign in</Link>
        </p>
      }
    >
      <AuthAvailabilityNotice isConfigured={isConfigured} />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField id="signup-name" label="Full name" error={errors.fullName}>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.currentTarget.value)}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'signup-name-error' : undefined}
            required
            className={authInputClassName(Boolean(errors.fullName))}
          />
        </AuthField>
        <AuthField id="signup-email" label="Email address" error={errors.email}>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'signup-email-error' : undefined}
            placeholder="you@example.com"
            required
            className={authInputClassName(Boolean(errors.email))}
          />
        </AuthField>
        <PasswordField
          id="signup-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          error={errors.password}
          hint="Use at least 8 characters."
        />
        <PasswordField
          id="signup-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
        <AuthError message={error ?? providerError} />
        <Button type="submit" disabled={busy} className="w-full gap-2 disabled:cursor-not-allowed disabled:opacity-55">
          {isSubmitting ? 'Creating account…' : 'Create account'}
          {!isSubmitting ? <ArrowRight size={16} aria-hidden="true" /> : null}
        </Button>
      </form>
    </AuthShell>
  )
}
