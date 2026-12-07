import { useEffect, useState } from 'react'
import type { ServiceCatalogItem } from '../features/services/types'
import { subscribePublishedServices } from '../features/firestore/firestoreService'
import { firestoreDb } from '../lib/firebase'
import { bookingServices } from '../data/services'

export type PublicService = ServiceCatalogItem & { coverImageURL: string | null }

export function mergePublishedServices(publishedServices: PublicService[]) {
  const catalogById = new Map(bookingServices.map((service) => [service.id, service]))
  return publishedServices.map((service) => ({
    ...catalogById.get(service.id),
    ...service,
    coverImageURL: service.coverImageURL ?? catalogById.get(service.id)?.coverImageURL ?? null,
  }))
}

export function usePublicServices() {
  const [services, setServices] = useState<PublicService[]>(() =>
    bookingServices,
  )
  const [loading, setLoading] = useState(Boolean(firestoreDb))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firestoreDb) {
      setServices(bookingServices)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)
    let unsubscribe: (() => void) | undefined
    try {
      unsubscribe = subscribePublishedServices(
        (publishedServices) => {
          if (active) {
            setServices(mergePublishedServices(publishedServices))
            setLoading(false)
          }
        },
        (serviceError) => {
          if (active) {
            setServices([])
            setError(serviceError.message)
            setLoading(false)
          }
        },
      )
    } catch (serviceError) {
      if (active) {
        setServices([])
        setError(serviceError instanceof Error ? serviceError.message : 'Unable to load published services.')
        setLoading(false)
      }
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return { services, loading, error }
}
