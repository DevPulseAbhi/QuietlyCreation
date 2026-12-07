import { useEffect, useState } from 'react'
import { Container } from '../../components/common/Container'
import { Reveal } from '../../components/common/Reveal'
import { subscribeApprovedGalleryItems } from '../../features/firestore/firestoreService'
import type { ApprovedGalleryItem } from '../../features/firestore/types'
import { firestoreDb } from '../../lib/firebase'

export function GalleryPage() {
  const [items, setItems] = useState<ApprovedGalleryItem[]>([])
  const [loading, setLoading] = useState(Boolean(firestoreDb))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firestoreDb) {
      setLoading(false)
      return
    }
    let active = true
    let unsubscribe: (() => void) | undefined
    try {
      unsubscribe = subscribeApprovedGalleryItems(
        (publishedItems) => {
          if (active) {
            setItems(publishedItems)
            setLoading(false)
          }
        },
        (galleryError) => {
          if (active) {
            setError(galleryError.message)
            setLoading(false)
          }
        },
      )
    } catch (galleryError) {
      if (active) {
        setError(galleryError instanceof Error ? galleryError.message : 'Unable to load the gallery.')
        setLoading(false)
      }
    }
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return (
    <section className="min-h-[65vh] bg-ivory py-16 sm:py-24">
      <Container>
        <Reveal>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-muted-rose">Beauty gallery</p>
          <h1 className="mt-3 font-heading text-5xl text-espresso sm:text-6xl">A little inspiration, in colour.</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-espresso/65">
            Published images shared by Quietly Creation.
          </p>
        </Reveal>

        {loading ? <p role="status" className="mt-10 rounded-2xl bg-soft-white p-6 text-sm text-espresso/65">Loading published gallery images…</p> : null}
        {error ? <p role="alert" className="mt-10 rounded-2xl bg-red-50 p-6 text-sm leading-6 text-red-900">{error}</p> : null}
        {!loading && !error && items.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-espresso/10 bg-soft-white p-8 text-center text-sm leading-7 text-espresso/65">
            The gallery is being prepared. Check back soon.
          </p>
        ) : null}
        {!loading && !error && items.length > 0 ? (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => (
              <Reveal key={item.id} delay={index * 0.04}>
                <figure className="group overflow-hidden rounded-[1.75rem] bg-soft-white shadow-soft">
                  <img src={item.imageURL} alt={item.altText} loading="lazy" decoding="async" className="aspect-[.85] w-full object-cover transition duration-700 group-hover:scale-[1.03]" />
                  <figcaption className="p-5">
                    <h2 className="font-heading text-2xl text-espresso">{item.title}</h2>
                    {item.description ? <p className="mt-2 text-sm leading-6 text-espresso/65">{item.description}</p> : null}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        ) : null}
      </Container>
    </section>
  )
}
