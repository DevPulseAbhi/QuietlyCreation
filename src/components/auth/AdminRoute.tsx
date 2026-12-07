import { useEffect, useState, type ReactNode } from 'react'
import { getIdTokenResult } from 'firebase/auth'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Container } from '../common/Container'
import { useAuth, getAuthErrorMessage } from '../../contexts/AuthContext'
import { firebaseAuth } from '../../lib/firebase'

type AdminRouteProps = {
  children: ReactNode
}

type AdminAccess = 'checking' | 'allowed' | 'denied'

export function AdminRoute({ children }: AdminRouteProps) {
  const { status } = useAuth()
  const location = useLocation()
  const [adminAccess, setAdminAccess] = useState<AdminAccess>('checking')
  const [authorizationError, setAuthorizationError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setAuthorizationError(null)

    if (status !== 'authenticated') {
      setAdminAccess('checking')
      return () => {
        active = false
      }
    }

    const user = firebaseAuth?.currentUser
    if (!user) {
      setAdminAccess('denied')
      return () => {
        active = false
      }
    }

    setAdminAccess('checking')
    void (async () => {
      try {
        await user.getIdToken(true)
        const token = await getIdTokenResult(user)
        if (active) {
          setAdminAccess(token.claims.admin === true ? 'allowed' : 'denied')
        }
      } catch (error) {
        if (active) {
          setAuthorizationError(getAuthErrorMessage(error, 'Could not verify administrator access.'))
          setAdminAccess('denied')
        }
      }
    })()

    return () => {
      active = false
    }
  }, [status])

  if (status === 'loading' || (status === 'authenticated' && adminAccess === 'checking')) {
    return (
      <section className="min-h-screen bg-ivory py-24">
        <Container size="narrow">
          <p role="status" className="rounded-2xl bg-soft-white p-8 text-center text-sm text-espresso/70">
            Checking administrator authorization…
          </p>
        </Container>
      </section>
    )
  }

  if (status === 'signedOut') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    )
  }

  if (status === 'unconfigured' || adminAccess === 'denied') {
    return (
      <section className="min-h-screen bg-ivory py-16 sm:py-24">
        <Container size="narrow">
          <div className="rounded-[2rem] border border-muted-rose/20 bg-soft-white p-8 text-center shadow-soft sm:p-12">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-rose">Restricted area</p>
            <h1 className="mt-4 font-heading text-4xl text-espresso">Administrator access required.</h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-espresso/65">
              Access is limited to signed-in accounts with the server-assigned <code>admin: true</code> Firebase token claim.
            </p>
            {status === 'unconfigured' ? (
              <p role="alert" className="mt-5 text-sm text-espresso/70">
                Firebase Authentication is not configured, so administrator access cannot be verified.
              </p>
            ) : null}
            {authorizationError ? (
              <p role="alert" className="mt-5 text-sm text-red-900">{authorizationError}</p>
            ) : null}
            <Link to="/" className="mt-7 inline-flex rounded-full bg-espresso px-6 py-3 text-sm font-semibold text-soft-white transition hover:bg-muted-rose">
              Return to website
            </Link>
          </div>
        </Container>
      </section>
    )
  }

  return children
}
