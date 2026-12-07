import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { AuthError, AuthAvailabilityNotice, AuthShell } from '../../components/auth/AuthShell'
import { AuthField, authInputClassName } from '../../components/auth/AuthField'
import { PasswordField } from '../../components/auth/PasswordField'
import { Button } from '../../components/common/Button'
import { getAuthErrorMessage, useAuth } from '../../contexts/AuthContext'
import { getSafeReturnPath } from '../../features/auth/returnPath'

export function LoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login, loginWithGoogle, isConfigured, status, error: providerError, clearError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [googlePending, setGooglePending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailError(undefined)
    setError(null)
    clearError()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter a valid email address.')
      return
    }

    if (!password) {
      setError('Enter your password.')
      return
    }

    setIsSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      navigate(getSafeReturnPath(location.state), { replace: true })
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError, 'Unable to sign in. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    setError(null)
    clearError()
    setGooglePending(true)
    try {
      await loginWithGoogle()
      navigate(getSafeReturnPath(location.state), { replace: true })
    } catch (signInError) {
      setError(getAuthErrorMessage(signInError, 'Unable to continue with Google. Please try again.'))
    } finally {
      setGooglePending(false)
    }
  }

  const busy = isSubmitting || googlePending || status === 'loading'

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your account."
      description="Sign in to manage your home-visit requests and account details."
      footer={
        <p className="text-center text-sm text-espresso/65">
          New to Quietly Creation?{' '}
          <Link to="/register" state={location.state} className="font-semibold text-muted-rose hover:underline">Create an account</Link>
        </p>
      }
    >
      <AuthAvailabilityNotice isConfigured={isConfigured} />
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <AuthField id="login-email" label="Email address" error={emailError}>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.currentTarget.value)
              setEmailError(undefined)
            }}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? 'login-email-error' : undefined}
            placeholder="you@example.com"
            required
            className={authInputClassName(Boolean(emailError))}
          />
        </AuthField>
        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <div className="-mt-2 text-right">
          <Link to="/forgot-password" className="text-xs font-semibold text-muted-rose hover:underline">
            Forgot password?
          </Link>
        </div>
        <AuthError message={error ?? providerError} />
        <Button type="submit" disabled={busy} className="w-full gap-2 disabled:cursor-not-allowed disabled:opacity-55">
          {isSubmitting ? 'Signing in…' : 'Sign in'}
          {!isSubmitting ? <ArrowRight size={16} aria-hidden="true" /> : null}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-espresso/40">
        <span className="h-px flex-1 bg-espresso/10" />
        Or continue with
        <span className="h-px flex-1 bg-espresso/10" />
      </div>
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={!isConfigured || busy}
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-espresso/20 bg-soft-white px-5 py-3 text-sm font-semibold text-espresso transition hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full border border-espresso/15 font-bold text-muted-rose">G</span>
        {googlePending ? 'Connecting…' : 'Continue with Google'}
      </button>
      {!isConfigured ? (
        <p className="mt-2 text-center text-xs text-espresso/50">Google sign-in will be enabled with Firebase Authentication.</p>
      ) : null}
      <p className="mt-6 text-center text-xs text-espresso/50">
        You can also <Link to="/account/preview" className="font-semibold text-muted-rose hover:underline">preview the dashboard layout</Link>.
      </p>
    </AuthShell>
  )
}
