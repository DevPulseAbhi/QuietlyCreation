import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowRight, CalendarDays, MessageCircleHeart, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { Container } from '../../components/common/Container'
import { Reveal } from '../../components/common/Reveal'
import { SectionHeading } from '../../components/common/SectionHeading'
import { GalleryPreviewCard } from '../../components/home/GalleryPreviewCard'
import { usePublicServices } from '../../hooks/usePublicServices'
import { serviceCategories } from '../../features/services/serviceCategories'
import { listPublishedReviews, type PublishedReview } from '../../features/reviews/reviewService'

const galleryReferences = [
  {
    src: '/assets/gallery/chelson-tamares-vtQHwU4F13s-unsplash.jpg',
    alt: 'Soft, neutral manicure photographed in warm natural light.',
  },
  {
    src: '/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg',
    alt: 'Decorative blush nail art with delicate floral detail.',
  },
  {
    src: '/assets/gallery/pexels-svliiim-34885844.jpg',
    alt: 'Bright pink nail art with small decorative accents.',
  },
]

export function HomePage() {
  const [heroImageFailed, setHeroImageFailed] = useState(false)
  const [publishedReviews, setPublishedReviews] = useState<PublishedReview[]>([])
  const [reviewsError, setReviewsError] = useState<string | null>(null)
  const prefersReducedMotion = useReducedMotion()
  const { services, loading, error } = usePublicServices()
  const activeCategories = serviceCategories.filter((category) =>
    services.some((service) => service.categoryId === category.id),
  )

  useEffect(() => {
    let active = true
    listPublishedReviews().then((reviews) => {
      if (active) setPublishedReviews(reviews)
    }).catch((error: unknown) => {
      if (active) setReviewsError(error instanceof Error ? error.message : 'Approved reviews are temporarily unavailable.')
    })
    return () => { active = false }
  }, [])

  return (
    <>
      <section
        id="home"
        aria-labelledby="hero-heading"
        className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_78%_38%,rgba(215,181,165,.42),transparent_36%),linear-gradient(125deg,#F7F0E8_0%,#F4E7DD_54%,#E8D5C5_100%)]"
      >
        <div aria-hidden="true" className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full border border-white/50" />
        <div aria-hidden="true" className="absolute -right-16 -top-12 h-[27rem] w-[27rem] rounded-full border border-white/40" />
        <Container size="wide" className="relative grid min-h-[760px] items-center gap-10 pb-20 pt-16 lg:grid-cols-[1fr_.88fr] lg:gap-16 lg:pb-24 lg:pt-14">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 max-w-2xl py-10 lg:py-16"
          >
            <p className="mb-6 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.3em] text-muted-rose">
              <span className="h-px w-9 bg-muted-rose/70" />
              Quietly Creation
            </p>
            <h1 id="hero-heading" className="font-heading text-[clamp(3.25rem,8vw,7.25rem)] leading-[0.83] tracking-[-0.045em] text-espresso">
              Where beauty meets your fingertips.
            </h1>
            <p className="mt-8 max-w-lg text-base leading-8 text-espresso/75 sm:text-lg">
              A little colour, a little creativity, and nails that feel uniquely yours.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button as={Link} to="/booking" className="gap-2">
                <CalendarDays size={17} aria-hidden="true" />
                Request a Home Visit
              </Button>
              <Button as={Link} to="/gallery" variant="secondary" className="gap-2">
                Explore Our Creations
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
            <a href="#services" className="mt-12 inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-espresso/60 transition hover:text-muted-rose">
              Explore services
              <ArrowDown size={15} aria-hidden="true" />
            </a>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{
              opacity: 1,
              scale: prefersReducedMotion ? 1 : [1, 1.018, 1],
            }}
            transition={prefersReducedMotion ? { duration: 0 } : {
              opacity: { duration: 0.9, delay: 0.1 },
              scale: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="relative mx-auto w-full max-w-[36rem]"
          >
            <div className="absolute -inset-4 -rotate-2 rounded-t-[13rem] rounded-b-[2.5rem] border border-white/70 sm:-inset-5" />
            <div className="relative aspect-[.9] overflow-hidden rounded-t-[12rem] rounded-b-[2.1rem] bg-[linear-gradient(145deg,#E8D5C5,#D7B5A5_55%,#F7F0E8)] shadow-soft">
              {!heroImageFailed ? (
                <img
                  src="/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg"
                  alt="Close-up of detailed nail art in warm natural light."
                  width="1024"
                  height="1024"
                  decoding="async"
                  onError={() => setHeroImageFailed(true)}
                  className="h-full w-full object-cover object-[58%_center]"
                />
              ) : (
                <div
                  role="img"
                  aria-label="Warm ivory, blush and beige gradient beauty illustration."
                  className="h-full w-full bg-[radial-gradient(ellipse_at_60%_35%,rgba(255,253,252,.9),transparent_38%),linear-gradient(145deg,#F7F0E8,#D7B5A5_58%,#E8D5C5)]"
                />
              )}
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-espresso/25 via-transparent to-white/10" />
              <div className="absolute bottom-6 left-5 right-5 flex items-center justify-between rounded-2xl border border-white/45 bg-soft-white/80 px-5 py-4 shadow-soft backdrop-blur-sm sm:bottom-8 sm:left-8 sm:right-8">
                <div>
                  <p className="font-heading text-xl text-espresso">A softer kind of beauty</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-espresso/55">Quiet luxury, thoughtful details</p>
                </div>
                <Sparkles size={20} className="shrink-0 text-muted-rose" aria-hidden="true" />
              </div>
            </div>
          </motion.div>
        </Container>
        <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-soft-white/50 to-transparent" />
      </section>

      <section id="services" aria-labelledby="services-heading" className="scroll-mt-24 bg-soft-white py-24 sm:py-32">
        <Container>
          <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              id="services-heading"
              eyebrow="The Service Menu"
              title="A little something, just for you."
              description="Browse the service categories and explore the current offerings."
            />
            <Button as={Link} to="/services" variant="secondary" className="shrink-0 gap-2 self-start md:self-auto">
              Explore services <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Reveal>
          {loading ? (
            <p role="status" className="mt-10 rounded-2xl bg-ivory/70 p-5 text-sm text-espresso/65">Loading service categories…</p>
          ) : null}
          {error ? (
            <p role="alert" className="mt-10 rounded-2xl border border-red-800/20 bg-red-50 p-5 text-sm text-red-900">{error}</p>
          ) : null}
          {!loading && !error && activeCategories.length > 0 ? (
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {activeCategories.map((category, index) => {
                const count = services.filter((service) => service.categoryId === category.id).length
                return (
                  <Reveal key={category.id} delay={index * 0.05}>
                    <Link
                      to={`/services#category-${category.id}`}
                      className="group flex h-full min-h-40 flex-col justify-between rounded-[1.75rem] border border-espresso/10 bg-ivory/65 p-6 transition hover:-translate-y-1 hover:border-muted-rose/40 hover:bg-ivory hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-muted-rose focus-visible:ring-offset-2"
                    >
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-soft-white text-muted-rose transition group-hover:bg-beige/60">
                        <Sparkles size={18} aria-hidden="true" />
                      </span>
                      <span className="mt-6 flex items-end justify-between gap-3">
                        <span>
                          <span className="block font-heading text-2xl text-espresso">{category.name}</span>
                          <span className="mt-1 block text-xs text-espresso/55">{count} {count === 1 ? 'service' : 'services'}</span>
                        </span>
                        <ArrowRight size={18} className="mb-1 shrink-0 text-muted-rose transition group-hover:translate-x-1" aria-hidden="true" />
                      </span>
                    </Link>
                  </Reveal>
                )
              })}
            </div>
          ) : null}
          {!loading && !error && activeCategories.length === 0 ? (
            <p className="mt-10 rounded-2xl border border-espresso/10 bg-ivory/60 p-6 text-sm leading-6 text-espresso/65">
              No service categories are currently available. Please check back soon.
            </p>
          ) : null}
        </Container>
      </section>

      <section id="gallery" aria-labelledby="gallery-heading" className="scroll-mt-24 overflow-hidden bg-[#F2E8DF] py-24 sm:py-32">
        <Container>
          <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              id="gallery-heading"
              eyebrow="A Visual Note"
              title="A little inspiration, in colour."
              description="An editorial preview using supplied sample photography. These images are references only—not confirmed Quietly Creation client work."
            />
            <Button as={Link} to="/gallery" variant="secondary" className="shrink-0 gap-2 self-start md:self-auto">
              Visit the gallery <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Reveal>
          <div className="mt-14 grid items-start gap-5 md:grid-cols-3 md:gap-7">
            {galleryReferences.map((image, index) => (
              <GalleryPreviewCard
                key={image.src}
                {...image}
                index={index + 1}
                className={index === 1 ? 'md:mt-16' : ''}
                delay={index * 0.1}
              />
            ))}
          </div>
        </Container>
      </section>

      <section id="about" aria-labelledby="about-heading" className="scroll-mt-24 bg-soft-white py-24 sm:py-32">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_.9fr] lg:gap-20">
          <Reveal>
            <SectionHeading
              id="about-heading"
              eyebrow="Meet the artist"
              title="A little care, right at home."
              description="Quietly Creation is an independent home-visit beauty service led by Srishti Deshwal. Thoughtful details and a warm, unhurried experience come to you."
            />
            <p className="mt-6 max-w-xl text-sm leading-7 text-espresso/65">
              Send a request with your preferred service, date and time. Srishti reviews each request and confirms the visit details personally.
            </p>
            <Button as={Link} to="/about" variant="ghost" className="mt-5 gap-2 px-0">
              More about Srishti <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Reveal>
          <Reveal direction="right">
            <div className="relative overflow-hidden rounded-[2rem] bg-espresso px-8 py-12 text-soft-white sm:px-12 sm:py-16">
              <div aria-hidden="true" className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-white/10" />
              <div aria-hidden="true" className="absolute -right-8 -top-12 h-52 w-52 rounded-full border border-white/10" />
              <p className="relative text-[10px] font-bold uppercase tracking-[0.25em] text-rose">Our philosophy</p>
              <p className="relative mt-8 font-heading text-5xl leading-[1.02] sm:text-6xl">
                Quiet luxury.
                <br />
                Thoughtful details.
                <br />
                Beautiful creations.
              </p>
              <div className="relative mt-10 h-px w-16 bg-rose/70" />
              <p className="relative mt-5 text-sm text-soft-white/65">The Quietly Creation feeling</p>
            </div>
          </Reveal>
        </Container>
      </section>

      <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-24 bg-ivory py-24 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeading
              id="reviews-heading"
              eyebrow="Kind Words"
              title="A space for your stories."
              description="Real reflections from customers who have shared their experience."
              align="center"
            />
            {reviewsError ? <p role="status" className="mx-auto mt-8 max-w-3xl text-center text-sm text-espresso/55">Customer reflections are temporarily unavailable.</p> : null}
            {publishedReviews.length ? (
              <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {publishedReviews.map((review, index) => (
                  <Reveal key={review.id} delay={index * 0.06}>
                    <article className="h-full rounded-[1.75rem] border border-espresso/10 bg-soft-white p-6 sm:p-7">
                      <div className="flex items-center justify-between gap-3">
                        <p className="tracking-[0.16em] text-muted-rose" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(Math.max(0, 5 - review.rating))}</p>
                        <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-espresso/45">Verified booking</span>
                      </div>
                      {review.title ? <h3 className="mt-5 font-heading text-2xl text-espresso">{review.title}</h3> : null}
                      <p className="mt-3 text-sm leading-7 text-espresso/70">“{review.text}”</p>
                      <p className="mt-6 border-t border-espresso/10 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-rose">{review.serviceName}</p>
                    </article>
                  </Reveal>
                ))}
              </div>
            ) : !reviewsError ? (
              <div className="mx-auto mt-12 max-w-3xl rounded-[2rem] border border-espresso/10 bg-soft-white/75 px-6 py-12 text-center sm:px-12">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-beige/60 text-muted-rose"><MessageCircleHeart size={24} aria-hidden="true" /></div>
                <h3 className="mt-5 font-heading text-3xl text-espresso">Your words will live here.</h3>
                <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-espresso/65">There are no approved reviews yet. Customer feedback appears here after it has been reviewed.</p>
              </div>
            ) : null}
          </Reveal>
        </Container>
      </section>

      <section id="booking" aria-labelledby="booking-heading" className="scroll-mt-24 overflow-hidden bg-[radial-gradient(ellipse_at_82%_15%,rgba(215,181,165,.3),transparent_34%),linear-gradient(120deg,#59443C,#47352F)] py-20 text-soft-white sm:py-28">
        <Container className="relative flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
          <Reveal>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.25em] text-rose">A moment for you</p>
            <h2 id="booking-heading" className="max-w-3xl font-heading text-5xl leading-[0.98] sm:text-6xl">
              Your next little ritual starts here.
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-7 text-soft-white/65">
              Send a home-visit request for Srishti to review. The date and time are not confirmed until she accepts, and no payment is taken now.
            </p>
          </Reveal>
          <Reveal direction="right">
            <Button as={Link} to="/booking" variant="secondary" className="shrink-0 gap-2 border-soft-white/40 bg-soft-white text-espresso hover:bg-ivory">
              <CalendarDays size={17} aria-hidden="true" />
              Request a home visit
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Reveal>
        </Container>
      </section>
    </>
  )
}
