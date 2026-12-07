import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AuthService, AuthUser, RegistrationCredentials, SignInCredentials } from '../features/auth/types'
import type { CustomerProfile, CustomerProfileUpdate } from '../features/customer/types'
import { AuthServiceUnavailableError } from '../features/auth/types'
import { useCustomerDataService } from './CustomerDataContext'
import { getFirebaseErrorMessage } from '../lib/firebaseErrors'

export type AuthStatus = 'unconfigured' | 'loading' | 'signedOut' | 'authenticated'

type AuthContextValue = {
  currentUser: AuthUser | null
  userProfile: CustomerProfile | null
  loading: boolean
  authenticating: boolean
  status: AuthStatus
  error: string | null
  isConfigured: boolean
  login: (credentials: SignInCredentials) => Promise<AuthUser>
  register: (credentials: RegistrationCredentials) => Promise<AuthUser>
  loginWithGoogle: () => Promise<AuthUser>
  logout: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updateProfile: (changes: CustomerProfileUpdate) => Promise<CustomerProfile>
  clearError: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

type AuthProviderProps = {
  children: ReactNode
  service?: AuthService
}

const fallbackOperationError = 'We could not complete that authentication request. Please try again.'
const fallbackSessionError = 'We could not restore your Firebase Authentication session.'

export function AuthProvider({ children, service }: AuthProviderProps) {
  const customerDataService = useCustomerDataService()
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [userProfile, setUserProfile] = useState<CustomerProfile | null>(null)
  const [loading, setLoading] = useState(Boolean(service))
  const [authenticating, setAuthenticating] = useState(false)
  const [status, setStatus] = useState<AuthStatus>(service ? 'loading' : 'unconfigured')
  const [error, setError] = useState<string | null>(null)
  const profileRequestId = useRef(0)

  const synchronizeUser = useCallback(async (
    authUser: AuthUser | null,
    isActive: () => boolean = () => true,
  ) => {
    const requestId = ++profileRequestId.current
    setCurrentUser(authUser)
    setError(null)

    if (!authUser) {
      setUserProfile(null)
      setLoading(false)
      setStatus(service ? 'signedOut' : 'unconfigured')
      return
    }

    setLoading(true)
    setStatus('loading')

    if (!customerDataService) {
      setUserProfile(null)
      setLoading(false)
      setStatus('authenticated')
      return
    }

    try {
      const profile = await customerDataService.getProfile(authUser.uid)
      if (!isActive() || requestId !== profileRequestId.current) {
        return
      }
      if (profile && profile.uid !== authUser.uid) {
        throw new Error('The customer profile does not match the signed-in account.')
      }
      setUserProfile(profile)
      setLoading(false)
      setStatus('authenticated')
    } catch (profileError) {
      if (!isActive() || requestId !== profileRequestId.current) {
        return
      }
      setUserProfile(null)
      setError(getFirebaseErrorMessage(profileError, 'Your sign-in is active, but your customer profile could not be loaded.'))
      setLoading(false)
      setStatus('authenticated')
    }
  }, [customerDataService, service])

  useEffect(() => {
    let active = true

    if (!service) {
      profileRequestId.current += 1
      setCurrentUser(null)
      setUserProfile(null)
      setLoading(false)
      setStatus('unconfigured')
      setError(null)
      return () => {
        active = false
      }
    }

    setLoading(true)
    setStatus('loading')
    try {
      const unsubscribe = service.subscribe(
        (authUser) => {
          if (active) {
            void synchronizeUser(authUser, () => active)
          }
        },
        (sessionError) => {
          if (!active) {
            return
          }
          profileRequestId.current += 1
          setCurrentUser(null)
          setUserProfile(null)
          setLoading(false)
          setStatus('signedOut')
          setError(getFirebaseErrorMessage(sessionError, fallbackSessionError))
        },
      )

      return () => {
        active = false
        profileRequestId.current += 1
        unsubscribe()
      }
    } catch (subscriptionError) {
      setCurrentUser(null)
      setUserProfile(null)
      setLoading(false)
      setStatus('signedOut')
      setError(getFirebaseErrorMessage(subscriptionError, fallbackSessionError))
      return () => {
        active = false
      }
    }
  }, [service, synchronizeUser])

  const run = useCallback(async <Result,>(
    operation: (authService: AuthService) => Promise<Result>,
  ): Promise<Result> => {
    if (!service) {
      const unavailable = new AuthServiceUnavailableError()
      setError(unavailable.message)
      throw unavailable
    }

    setError(null)
    try {
      return await operation(service)
    } catch (operationError) {
      setError(getFirebaseErrorMessage(operationError, fallbackOperationError))
      throw operationError
    }
  }, [service])

  const authenticate = useCallback(async (
    operation: (authService: AuthService) => Promise<AuthUser>,
  ) => {
    setAuthenticating(true)
    try {
      const authUser = await run(operation)
      await synchronizeUser(authUser)
      return authUser
    } finally {
      setAuthenticating(false)
    }
  }, [run, synchronizeUser])

  const login = useCallback((credentials: SignInCredentials) =>
    authenticate((authService) => authService.login(credentials)), [authenticate])

  const register = useCallback((credentials: RegistrationCredentials) =>
    authenticate((authService) => authService.register(credentials)), [authenticate])

  const loginWithGoogle = useCallback(() =>
    authenticate((authService) => authService.loginWithGoogle()), [authenticate])

  const logout = useCallback(() =>
    run((authService) => authService.logout()), [run])

  const resetPassword = useCallback((email: string) =>
    run((authService) => authService.resetPassword(email)), [run])

  const updateProfile = useCallback(async (changes: CustomerProfileUpdate) => {
    if (!currentUser || !customerDataService) {
      throw new Error('Customer profile updates are not configured.')
    }

    setError(null)
    try {
      const profile = await customerDataService.updateProfile(currentUser.uid, changes)
      if (profile.uid !== currentUser.uid) {
        throw new Error('The updated profile does not match the signed-in account.')
      }
      setUserProfile(profile)
      return profile
    } catch (profileError) {
      setError(getFirebaseErrorMessage(profileError, 'Unable to update your customer profile.'))
      throw profileError
    }
  }, [currentUser, customerDataService])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthContextValue>(() => ({
    currentUser,
    userProfile,
    loading,
    authenticating,
    status,
    error,
    isConfigured: Boolean(service),
    login,
    register,
    loginWithGoogle,
    logout,
    resetPassword,
    updateProfile,
    clearError,
  }), [
    currentUser,
    userProfile,
    loading,
    authenticating,
    status,
    error,
    service,
    login,
    register,
    loginWithGoogle,
    logout,
    resetPassword,
    updateProfile,
    clearError,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.')
  }
  return context
}

export function getAuthErrorMessage(error: unknown, fallback = fallbackOperationError) {
  if (error instanceof AuthServiceUnavailableError) {
    return error.message
  }
  return getFirebaseErrorMessage(error, fallback)
}
