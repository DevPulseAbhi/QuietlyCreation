import { ArrowRight, Heart, Home, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { Container } from '../../components/common/Container'
import { Reveal } from '../../components/common/Reveal'
import { SectionHeading } from '../../components/common/SectionHeading'
import { serviceCategories } from '../../features/services/serviceCategories'

const categoryDetails: Record<string, string> = {
  'nail-studio': 'Nail art, extensions and thoughtful finishing touches.',
  'skin-glow': 'Facial, cleanup, bleach and skincare services.',
  'makeup-moments': 'Makeup for everyday plans and special occasions.',
  'mehndi-art': 'Bridal, Arabic and traditional mehndi designs.',
  'hair-styling': 'Hair styling to get ready for the moment ahead.',
  'smooth-touch': 'Waxing and hair removal services.',
  'beauty-essentials': 'Threading, manicure, pedicure and grooming.',
}

export function AboutPage() {
  return (
    <main className="overflow-hidden bg-ivory">
      <section className="relative isolate bg-[#F2E8DF] pb-16 pt-14 sm:pb-24 sm:pt-20">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_.9fr] lg:gap-16">
            <Reveal>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-muted-rose">A little care, at home</p>
              <h1 className="max-w-2xl font-heading text-5xl leading-[.98] text-espresso sm:text-7xl">
                Beauty feels different when you’re comfortable.
              </h1>
              <p className="mt-7 max-w-xl text-base leading-8 text-espresso/75 sm:text-lg">
                Quietly Creation brings thoughtful beauty and self-care services to your doorstep, so you can enjoy a personal appointment in a place that already feels like yours.
              </p>
              <Button as={Link} to="/booking" className="mt-8 gap-2">
                Book Your Experience <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <p className="mt-4 text-xs leading-5 text-espresso/55">Share a preferred date and time; your visit is confirmed after your request is reviewed.</p>
            </Reveal>
            <Reveal direction="right" className="relative">
              <div className="absolute -bottom-5 -left-5 h-2/3 w-2/3 rounded-[2rem] bg-beige/70" aria-hidden="true" />
              <img
                src="/assets/gallery/chelson-tamares-vtQHwU4F13s-unsplash.jpg"
                alt="A softly lit manicure in warm, natural tones"
                className="relative aspect-[4/4.5] w-full rounded-[2rem] object-cover shadow-soft sm:aspect-[5/4] lg:aspect-[4/4.5]"
                fetchPriority="high"
              />
              <div className="absolute -bottom-3 right-4 rounded-2xl border border-white/70 bg-soft-white/95 px-5 py-4 shadow-soft sm:right-7">
                <p className="font-heading text-xl text-espresso">Thoughtful care,</p>
                <p className="mt-0.5 text-xs tracking-wide text-espresso/60">in the comfort of home</p>
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="bg-soft-white py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <Reveal>
            <SectionHeading eyebrow="Our story" title="Self-care that fits into your life." />
          </Reveal>
          <Reveal direction="right">
            <div className="border-l border-muted-rose/35 pl-6 sm:pl-10">
              <p className="font-heading text-3xl leading-snug text-espresso sm:text-4xl">
                “Beauty feels different when you’re comfortable.”
              </p>
              <p className="mt-6 text-base leading-8 text-espresso/70">
                At Quietly Creation, we believe self-care should fit into your life, not the other way around. We bring thoughtful beauty services to your doorstep, creating a comfortable and personal experience with care and attention to detail.
              </p>
              <p className="mt-4 text-base leading-8 text-espresso/70">
                Each visit is arranged around your request. You can take your time, settle in, and enjoy a little space for yourself without having to travel to an appointment.
              </p>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="bg-ivory py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading
              eyebrow="A visit that feels easy"
              title="Care, brought to your doorstep."
              description="A home visit can make a beauty appointment feel simpler and more personal. Here’s what you can expect when you get in touch."
              align="center"
            />
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              { icon: Home, title: 'Your space, your comfort', text: 'Enjoy your appointment at home, in familiar surroundings and at a pace that feels comfortable.' },
              { icon: Heart, title: 'A personal experience', text: 'Your request is reviewed personally, with care given to the details you share.' },
              { icon: Sparkles, title: 'A little time for you', text: 'Choose the service you have in mind and make room in your day for a thoughtful moment of self-care.' },
            ].map(({ icon: Icon, title, text }, index) => (
              <Reveal key={title} delay={index * 0.08}>
                <article className="h-full rounded-[1.75rem] border border-espresso/10 bg-soft-white p-7 sm:p-8">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-beige/45 text-muted-rose">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3 className="mt-6 font-heading text-2xl text-espresso">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-espresso/65">{text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-[#F2E8DF] py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading
              eyebrow="Ways to care for yourself"
              title="A thoughtful menu for different moments."
              description="From a small refresh to getting ready for a special occasion, explore the kinds of services available through Quietly Creation."
            />
          </Reveal>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {serviceCategories.map((category, index) => (
              <Reveal key={category.id} delay={index * 0.04}>
                <Link
                  to={`/services#category-${category.id}`}
                  className="group flex h-full items-center justify-between gap-4 rounded-2xl border border-espresso/10 bg-soft-white/80 p-5 transition hover:border-muted-rose/35 hover:bg-soft-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose"
                >
                  <span>
                    <span className="block font-heading text-2xl text-espresso">{category.name}</span>
                    <span className="mt-1 block text-xs leading-5 text-espresso/60">{categoryDetails[category.id]}</span>
                  </span>
                  <ArrowRight size={17} className="shrink-0 text-muted-rose transition group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Button as={Link} to="/services" variant="secondary" className="gap-2">
              Explore all services <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </Container>
      </section>

      <section className="bg-espresso py-20 text-soft-white sm:py-24">
        <Container className="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-center">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-rose">A moment for yourself</p>
            <h2 className="mt-3 max-w-2xl font-heading text-4xl leading-tight sm:text-5xl">Let’s make your next beauty appointment feel easy.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-soft-white/70">Tell us what you’re looking for and share a date and time that work for you.</p>
          </Reveal>
          <Reveal direction="right" className="shrink-0">
            <Button as={Link} to="/booking" variant="secondary" className="gap-2 border-soft-white/40 bg-transparent text-soft-white hover:bg-soft-white hover:text-espresso focus-visible:ring-offset-espresso">
              Book Your Experience <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Reveal>
        </Container>
      </section>
    </main>
  )
}
