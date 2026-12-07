import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Container } from '../common/Container'
import { useAuth } from '../../contexts/AuthContext'

type ProtectedRouteProps = {
  children: ReactNode
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <section className="bg-ivory py-24">
        <Container size="narrow">
          <p role="status" className="rounded-2xl bg-soft-white p-8 text-center text-sm text-espresso/70">
            Checking your account session…
          </p>
        </Container>
      </section>
    )
  }

  if (status === 'unconfigured') {
    return (
      <section className="bg-ivory py-16 sm:py-24">
        <Container size="narrow">
          <div className="rounded-[2rem] border border-muted-rose/20 bg-soft-white p-8 text-center shadow-soft sm:p-12">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-rose">Account access</p>
            <h1 className="mt-4 font-heading text-4xl text-espresso">Authentication isn’t connected yet.</h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-espresso/65">
              You are not signed in. Firebase Authentication must be configured before this protected dashboard can show personal information.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/login" className="rounded-full bg-espresso px-6 py-3 text-sm font-semibold text-soft-white transition hover:bg-muted-rose">
                Go to sign in
              </Link>
              <Link to="/account/preview" className="rounded-full border border-espresso/20 px-6 py-3 text-sm font-semibold text-espresso transition hover:bg-ivory">
                Preview dashboard layout
              </Link>
            </div>
          </div>
        </Container>
      </section>
    )
  }

  if (status === 'signedOut') {
    return <Navigate
      to="/login"
      replace
      state={{ from: `${location.pathname}${location.search}${location.hash}` }}
    />
  }

  return children
}
