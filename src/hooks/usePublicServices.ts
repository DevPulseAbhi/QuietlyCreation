import { useEffect, useState } from 'react'
import type { ServiceCatalogItem } from '../features/services/types'
import { subscribePublishedServices } from '../features/firestore/firestoreService'
import { firestoreDb } from '../lib/firebase'
import { resolveServiceCategory } from '../features/services/serviceCategories'

export type PublicService = ServiceCatalogItem & { coverImageURL: string | null }

export function mergePublishedServices(publishedServices: PublicService[]) {
  return publishedServices.map((service) => {
    const category = resolveServiceCategory(service.categoryId, service.categoryName)
    return { ...service, categoryId: category.id, categoryName: category.name }
  })
}

export function usePublicServices() {
  const [services, setServices] = useState<PublicService[]>([])
  const [loading, setLoading] = useState(Boolean(firestoreDb))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firestoreDb) {
      setServices([])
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
