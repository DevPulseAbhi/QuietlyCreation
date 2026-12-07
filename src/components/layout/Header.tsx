import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { CircleUserRound, Menu, X } from 'lucide-react'
import { Button } from '../common/Button'
import { Container } from '../common/Container'

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/services', label: 'Services' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/about', label: 'About' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/contact', label: 'Contact' },
]

export function Header() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-espresso/5 bg-ivory/90 backdrop-blur-md">
      <Container size="wide" className="flex h-[5.25rem] items-center justify-between gap-2">
        <Link to="/" className="shrink-0 whitespace-nowrap font-heading text-xl font-semibold tracking-tight text-espresso sm:text-2xl xl:text-3xl" aria-label="Quietly Creation home">
          Quietly Creation
        </Link>
        <nav className="hidden items-center gap-5 xl:flex 2xl:gap-7" aria-label="Primary navigation">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={'end' in link ? link.end : undefined}
              className={({ isActive }) =>
                `relative py-2 text-[13px] font-semibold transition hover:text-muted-rose ${isActive ? 'text-muted-rose' : 'text-espresso/75'}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          <Button as={Link} to="/account" variant="secondary" className="gap-2">
            <CircleUserRound size={16} aria-hidden="true" />
            My Account
          </Button>
          <Button as={Link} to="/booking">Request a Home Visit</Button>
        </div>
        <Link
          to="/account"
          onClick={() => setOpen(false)}
          aria-label="My Account"
          title="My Account"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-espresso/20 bg-soft-white/70 text-espresso transition hover:bg-soft-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose sm:w-auto sm:px-4 xl:hidden"
        >
          <CircleUserRound size={18} aria-hidden="true" />
          <span className="hidden text-xs font-semibold sm:inline">My Account</span>
        </Link>
        <button
          type="button"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-espresso/15 bg-soft-white/70 text-espresso transition hover:bg-soft-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose xl:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-primary-navigation"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </Container>
      <nav
        id="mobile-primary-navigation"
        className={`${open ? 'mx-5 mb-4 rounded-3xl border border-beige bg-soft-white p-5 shadow-soft' : 'hidden'} xl:hidden`}
        aria-label="Mobile navigation"
        aria-hidden={!open}
      >
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={'end' in link ? link.end : undefined}
            onClick={() => setOpen(false)}
            tabIndex={open ? undefined : -1}
            className="block rounded-xl px-4 py-3 text-sm font-semibold text-espresso hover:bg-ivory"
          >
            {link.label}
          </NavLink>
        ))}
        <Button
          as={Link}
          to="/booking"
          className="mt-3 w-full"
          onClick={() => setOpen(false)}
          tabIndex={open ? undefined : -1}
        >
          Request a Home Visit
        </Button>
      </nav>
    </header>
  )
}
