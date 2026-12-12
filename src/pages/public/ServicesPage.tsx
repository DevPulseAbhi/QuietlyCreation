import { ArrowLeft, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Container } from '../../components/common/Container'
import { Reveal } from '../../components/common/Reveal'
import { ServiceCard } from '../../components/services/ServiceCard'
import { usePublicServices } from '../../hooks/usePublicServices'
import { serviceCategories } from '../../features/services/serviceCategories'

export function ServicesPage() {
  const { services, loading, error } = usePublicServices()
  const categories = serviceCategories
    .map((category) => ({
      ...category,
      services: services.filter((service) => service.categoryId === category.id),
    }))
    .filter((category) => category.services.length > 0)

  return (
    <section className="min-h-[70vh] bg-ivory pb-24 pt-14 sm:pb-32 sm:pt-20">
      <Container>
        <Link
          to="/"
          className="mb-10 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-espresso/60 transition hover:text-muted-rose"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Back to home
        </Link>

        <Reveal>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-muted-rose">The Service Menu</p>
          <h1 className="max-w-3xl font-heading text-4xl leading-[0.98] text-espresso sm:text-6xl">
            A little colour, a little creativity.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-espresso/75">
            Explore our services and choose one for a home-visit request.
          </p>
        </Reveal>

        <div role="note" className="mt-10 flex gap-3 rounded-2xl border border-muted-rose/25 bg-soft-white/80 p-5 text-sm leading-6 text-espresso/75">
          <Info size={19} className="mt-0.5 shrink-0 text-muted-rose" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-espresso">Home-visit requests only.</strong>{' '}
            A request is not a confirmed visit. The date and time are agreed after review, and no payment is taken now.
          </p>
        </div>

        {loading ? (
          <p role="status" className="mt-12 rounded-2xl bg-soft-white p-6 text-sm text-espresso/65">
            Loading service updates…
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-12 rounded-2xl border border-red-800/20 bg-red-50 p-6 text-sm leading-6 text-red-900">
            {error}
          </p>
        ) : null}
        {!loading && !error && services.length === 0 ? (
          <p className="mt-12 rounded-2xl border border-espresso/10 bg-soft-white p-8 text-center text-sm leading-7 text-espresso/65">
            No services are currently available to request.
          </p>
        ) : null}

        <div className="mt-12 space-y-12">
          {categories.map((category, categoryIndex) => {
            return (
              <section id={`category-${category.id}`} key={category.id} aria-labelledby={`category-${categoryIndex + 1}`}>
                <Reveal>
                  <h2 id={`category-${categoryIndex + 1}`} className="mb-5 font-heading text-3xl text-espresso">
                    {category.name}
                  </h2>
                </Reveal>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
                  {category.services.map((service, index) => (
                    <Reveal key={service.id} delay={index * 0.06}>
                      <ServiceCard service={service} />
                    </Reveal>
                  ))}
                </div>
              </section>
            )
          })}
        </div>

        <p className="mt-12 text-center text-sm text-espresso/60">
          Have a question? <Link to="/contact" className="font-semibold text-muted-rose hover:underline">Contact Srishti</Link>.
        </p>
      </Container>
    </section>
  )
}
