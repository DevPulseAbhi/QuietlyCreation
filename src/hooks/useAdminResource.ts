import { useEffect, useState } from 'react'

type AdminSubscription<T> = (
  onData: (data: T) => void,
  onError: (error: Error) => void,
) => () => void

export function useAdminResource<T>(subscribe: AdminSubscription<T>) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setData(null)
    setLoading(true)
    setError(null)
    let unsubscribe: (() => void) | undefined
    try {
      unsubscribe = subscribe(
        (nextData) => {
          if (active) {
            setData(nextData)
            setLoading(false)
          }
        },
        (subscriptionError) => {
          if (active) {
            setError(subscriptionError.message)
            setLoading(false)
          }
        },
      )
    } catch (subscriptionError) {
      if (active) {
        setError(subscriptionError instanceof Error ? subscriptionError.message : 'Unable to load this section.')
        setLoading(false)
      }
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [subscribe])

  return { data, loading, error }
}
