import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Container } from '../common/Container'
import { useAuth } from '../../contexts/AuthContext'
import { getSafeReturnPath } from '../../features/auth/returnPath'

type GuestRouteProps = {
  children: ReactNode
}

export function GuestRoute({ children }: GuestRouteProps) {
  const { status, authenticating } = useAuth()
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

  if (status === 'authenticated' && !authenticating) {
    return <Navigate to={getSafeReturnPath(location.state)} replace />
  }

  return children
}
