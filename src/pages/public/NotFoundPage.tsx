import { Link } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { Container } from '../../components/common/Container'

export function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-ivory">
      <Container className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-muted-rose">404</p>
        <h1 className="mt-4 font-heading text-4xl text-espresso sm:text-6xl">This page could not be found.</h1>
        <Button as={Link} to="/" className="mt-8">Return Home</Button>
      </Container>
    </main>
  )
}
