import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Container } from '../common/Container'

type AuthShellProps = {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthShell({ eyebrow, title, description, children, footer }: AuthShellProps) {
  return (
    <section className="bg-ivory py-12 sm:py-16">
      <Container size="narrow">
        <div className="overflow-hidden rounded-[2rem] border border-espresso/10 bg-soft-white shadow-soft lg:grid lg:grid-cols-[.82fr_1.18fr]">
          <aside className="relative hidden min-h-full flex-col justify-between overflow-hidden bg-espresso p-10 text-soft-white lg:flex">
            <div aria-hidden="true" className="absolute -right-24 -top-20 h-80 w-80 rounded-full border border-white/10" />
            <div aria-hidden="true" className="absolute -right-10 top-4 h-56 w-56 rounded-full border border-white/10" />
            <Link to="/" className="relative font-heading text-3xl">Quietly Creation</Link>
            <div className="relative">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-rose">A little space for you</p>
              <p className="mt-5 font-heading text-4xl leading-tight">
                Quiet luxury.
                <br />
                Thoughtful details.
              </p>
              <p className="mt-5 text-sm leading-7 text-soft-white/65">
                A thoughtful place to keep your home-visit requests and account details together.
              </p>
            </div>
            <span className="relative text-xs text-soft-white/45">Thoughtfully created.</span>
          </aside>

          <div className="p-6 sm:p-10 lg:p-12">
            <Link to="/" className="mb-8 inline-flex text-xs font-semibold uppercase tracking-[0.15em] text-espresso/55 transition hover:text-muted-rose lg:hidden">
              Quietly Creation
            </Link>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-rose">{eyebrow}</p>
            <h1 className="mt-3 font-heading text-4xl leading-tight text-espresso sm:text-5xl">{title}</h1>
            <p className="mt-4 text-sm leading-7 text-espresso/65">{description}</p>
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-7 border-t border-espresso/10 pt-6">{footer}</div> : null}
          </div>
        </div>
      </Container>
    </section>
  )
}

type AuthAvailabilityNoticeProps = {
  isConfigured: boolean
}

export function AuthAvailabilityNotice({ isConfigured }: AuthAvailabilityNoticeProps) {
  if (isConfigured) {
    return null
  }

  return (
    <div role="note" className="mb-6 rounded-xl border border-muted-rose/25 bg-ivory px-4 py-3 text-xs leading-6 text-espresso/75">
      Firebase Authentication is not connected yet. This page is interface-only; submitting will not create an account or start a session.
    </div>
  )
}

type AuthErrorProps = {
  message: string | null
}

export function AuthError({ message }: AuthErrorProps) {
  return message ? (
    <p role="alert" className="rounded-xl border border-red-800/20 bg-red-50 px-4 py-3 text-sm leading-6 text-red-900">
      {message}
    </p>
  ) : null
}
