import { useEffect, useState } from 'react'
import {
  subscribePublicSettings,
  type PublicBusinessSettings,
} from '../features/firestore/firestoreService'
import { firestoreDb } from '../lib/firebase'

export function canSubmitBookingRequest(
  settings: PublicBusinessSettings | null,
  loading: boolean,
  error: string | null,
) {
  return !loading && error === null && settings?.isBookingOpen === true
}

export function usePublicSettings() {
  const [settings, setSettings] = useState<PublicBusinessSettings | null>(null)
  const [loading, setLoading] = useState(Boolean(firestoreDb))
  const [error, setError] = useState<string | null>(null)
  const [subscriptionAttempt, setSubscriptionAttempt] = useState(0)

  useEffect(() => {
    if (!firestoreDb) {
      setLoading(false)
      return
    }

    let active = true
    let unsubscribe: (() => void) | undefined
    setLoading(true)
    setError(null)
    try {
      unsubscribe = subscribePublicSettings(
        (nextSettings) => {
          if (active) {
            setSettings(nextSettings)
            setError(null)
            setLoading(false)
          }
        },
        (settingsError) => {
          if (active) {
            setError(settingsError.message)
            setLoading(false)
          }
        },
      )
    } catch (settingsError) {
      if (active) {
        setError(settingsError instanceof Error ? settingsError.message : 'Unable to load public settings.')
        setLoading(false)
      }
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [subscriptionAttempt])

  function retry() {
    setSettings(null)
    setLoading(Boolean(firestoreDb))
    setError(null)
    setSubscriptionAttempt((attempt) => attempt + 1)
  }

  return { settings, loading, error, retry }
}
