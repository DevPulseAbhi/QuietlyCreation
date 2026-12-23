import { Link } from 'react-router-dom'
import { Container } from '../common/Container'
import { usePublicSettings } from '../../hooks/usePublicSettings'

export function Footer() {
  const { settings } = usePublicSettings()
  return (
    <footer className="border-t border-espresso/10 bg-soft-white">
      <Container className="grid gap-10 py-14 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Link to="/" className="font-heading text-3xl text-espresso">{settings?.displayName ?? 'Quietly Creation'}</Link>
          <p className="mt-4 max-w-sm leading-7 text-espresso/65">
            Quiet luxury. Thoughtful details. Beautiful creations.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:gap-x-10">
          <Link to="/" className="hover:text-muted-rose">Home</Link>
          <Link to="/services" className="hover:text-muted-rose">Services</Link>
          <Link to="/gallery" className="hover:text-muted-rose">Gallery</Link>
          <Link to="/about" className="hover:text-muted-rose">About</Link>
          <Link to="/reviews" className="hover:text-muted-rose">Reviews</Link>
          <Link to="/contact" className="hover:text-muted-rose">Contact</Link>
          <Link to="/login" className="hover:text-muted-rose">My account</Link>
          <Link to="/booking" className="hover:text-muted-rose">Request a home visit</Link>
          {settings?.phone ? <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="hover:text-muted-rose">{settings.phone}</a> : null}
          {settings?.email ? <a href={`mailto:${settings.email}`} className="hover:text-muted-rose">{settings.email}</a> : null}
          {settings?.whatsapp ? <a href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`} className="hover:text-muted-rose">WhatsApp</a> : null}
          {Object.entries(settings?.socialLinks ?? {}).filter(([, url]) => !!url).map(([network, url]) => <a key={network} href={url} target="_blank" rel="noreferrer" className="capitalize hover:text-muted-rose">{network}</a>)}
        </nav>
      </Container>
      <Container className="flex flex-col gap-2 border-t border-espresso/10 py-6 text-xs text-espresso/55 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} Quietly Creation. All rights reserved.</span>
        <span>{settings?.contactAddress || 'Thoughtfully created for meaningful moments.'}</span>
      </Container>
    </footer>
  )
}
