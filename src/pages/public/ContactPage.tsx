import { ArrowUpRight, Home, Mail, Phone, Send } from 'lucide-react'
import { Container } from '../../components/common/Container'
import { Reveal } from '../../components/common/Reveal'
import { usePublicSettings } from '../../hooks/usePublicSettings'

const fieldClassName =
  'mt-2 w-full rounded-2xl border border-espresso/15 bg-ivory/55 px-4 py-3.5 text-sm text-espresso outline-none transition placeholder:text-espresso/40 focus:border-muted-rose focus:ring-2 focus:ring-muted-rose/20'

export function ContactPage() {
  const { settings, error: settingsError } = usePublicSettings()
  const contactPerson = settings?.contactPerson ?? ''
  const phone = settings?.phone ?? ''
  const email = settings?.email ?? ''
  return (
    <section
      aria-labelledby="contact-heading"
      className="overflow-hidden bg-[radial-gradient(ellipse_at_82%_10%,rgba(215,181,165,.35),transparent_35%),linear-gradient(145deg,#F7F0E8_0%,#F4E8DE_58%,#E8D5C5_100%)] py-16 sm:py-24"
    >
      <Container>
        <Reveal>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.28em] text-muted-rose">
            Get in touch
          </p>
          <h1
            id="contact-heading"
            className="max-w-3xl font-heading text-4xl leading-[0.96] tracking-[-0.03em] text-espresso sm:text-6xl lg:text-7xl"
          >
            We would love to hear from you.
          </h1>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-espresso/70 sm:text-base sm:leading-8">
            Questions about a home visit? Reach out to Srishti using the details below.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:mt-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-8">
          <Reveal className="h-full">
            <section
              aria-labelledby="contact-details-heading"
              className="relative h-full overflow-hidden rounded-[2rem] bg-espresso p-6 text-soft-white shadow-soft sm:p-9"
            >
              <div aria-hidden="true" className="absolute -right-20 -top-20 h-64 w-64 rounded-full border border-soft-white/10" />
              <div aria-hidden="true" className="absolute -right-8 -top-8 h-40 w-40 rounded-full border border-soft-white/10" />
              <div className="relative">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-rose">Quietly Creation</p>
                <h2 id="contact-details-heading" className="mt-3 font-heading text-3xl sm:text-4xl">
                  Contact details
                </h2>
                <p className="mt-3 text-sm text-soft-white/65">Contact person</p>
                <p className="mt-1 text-lg font-semibold">{contactPerson || 'Not provided'}</p>

                <div className="mt-8 space-y-3">
                  <div className="group flex items-start gap-4 rounded-2xl border border-soft-white/15 bg-soft-white/5 p-4 transition hover:border-rose/60 hover:bg-soft-white/10">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose/15 text-rose">
                      <Phone size={18} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold uppercase tracking-[0.13em] text-soft-white/55">Phone</span>
                      {phone ? (
                        <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="mt-1 block break-all text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose">{phone}</a>
                      ) : <span className="mt-1 block text-sm text-soft-white/60">Not provided</span>}
                    </span>
                    <ArrowUpRight size={16} className="mt-1 shrink-0 text-soft-white/45 transition group-hover:text-rose" aria-hidden="true" />
                  </div>

                  <div className="group flex items-start gap-4 rounded-2xl border border-soft-white/15 bg-soft-white/5 p-4 transition hover:border-rose/60 hover:bg-soft-white/10">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose/15 text-rose">
                      <Mail size={18} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold uppercase tracking-[0.13em] text-soft-white/55">Email</span>
                      {email ? <a href={`mailto:${email}`} className="mt-1 block break-all text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose">{email}</a> : <span className="mt-1 block text-sm text-soft-white/60">Not provided</span>}
                    </span>
                    <ArrowUpRight size={16} className="mt-1 shrink-0 text-soft-white/45 transition group-hover:text-rose" aria-hidden="true" />
                  </div>

                  <div className="flex items-start gap-4 rounded-2xl border border-soft-white/15 bg-soft-white/5 p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose/15 text-rose">
                      <Home size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-[0.13em] text-soft-white/55">Home-visit coverage</p>
                      <p className="mt-1 text-sm leading-6">
                        {settings?.serviceAreas.length
                          ? settings.serviceAreas.map((area) => `${area.locality}, ${area.city} · ${area.pincodes.join(', ')}`).join('; ')
                          : 'Services are provided at the customer’s home. Coverage is confirmed with each request.'}
                      </p>
                      <p className="mt-2 text-xs leading-5 text-soft-white/55">
                        There is no public studio address or walk-in location.
                      </p>
                    </div>
                  </div>
                </div>
                {settings?.whatsapp ? <a className="mt-3 block text-sm underline" href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`}>WhatsApp: {settings.whatsapp}</a> : null}
                {settings?.contactAddress ? <address className="mt-3 whitespace-pre-line text-sm not-italic">{settings.contactAddress}</address> : null}
                <div className="mt-4 flex flex-wrap gap-4 text-sm">{Object.entries(settings?.socialLinks ?? {}).filter(([, url]) => !!url).map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className="capitalize underline">{name}</a>)}</div>
              </div>
            </section>
          </Reveal>

          <Reveal delay={0.08} className="h-full">
            <section
              aria-labelledby="contact-form-heading"
              className="h-full rounded-[2rem] border border-espresso/10 bg-soft-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-9"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-muted-rose">A note to Srishti</p>
              <h2 id="contact-form-heading" className="mt-3 font-heading text-3xl text-espresso sm:text-4xl">
                Send us a message
              </h2>
              <p className="mt-3 text-sm leading-7 text-espresso/65">
                Leave a few details and a note about your home visit.
              </p>

              <form className="mt-7 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="text-xs font-semibold text-espresso/80">Your name</label>
                    <input id="contact-name" name="name" type="text" autoComplete="name" className={fieldClassName} />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="text-xs font-semibold text-espresso/80">Email address</label>
                    <input id="contact-email" name="email" type="email" autoComplete="email" className={fieldClassName} />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-phone" className="text-xs font-semibold text-espresso/80">Phone number <span className="font-normal text-espresso/50">(optional)</span></label>
                  <input id="contact-phone" name="phone" type="tel" autoComplete="tel" className={fieldClassName} />
                </div>
                <div>
                  <label htmlFor="contact-message" className="text-xs font-semibold text-espresso/80">Your message</label>
                  <textarea id="contact-message" name="message" rows={5} className={`${fieldClassName} resize-y`} />
                </div>
                <p id="contact-form-note" className="text-xs leading-5 text-espresso/60">
                  Message sending is not connected yet. For now, please use the phone or email links.
                </p>
                <button
                  type="submit"
                  disabled
                  aria-describedby="contact-form-note"
                  className="inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-full border border-espresso/20 bg-espresso/40 px-6 py-3 text-sm font-semibold tracking-[0.08em] text-soft-white/80"
                >
                  <Send size={15} aria-hidden="true" />
                  Sending unavailable
                </button>
              </form>
              {settingsError ? <p role="status" className="mt-5 text-xs leading-5 text-rose/90">Some public contact details could not be refreshed. Use the phone or email links to get in touch.</p> : null}
            </section>
          </Reveal>
        </div>
      </Container>
    </section>
  )
}
