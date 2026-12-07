import {
  GoogleAuthProvider,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import type { AuthService } from './types'
import { ensureUserProfile } from '../firestore/firestoreService'
import { firebaseAuth, firestoreDb } from '../../lib/firebase'
import { FirebaseServiceError, toFirebaseServiceError } from '../../lib/firebaseErrors'

function mapAuthUser(user: User) {
  return {
    uid: user.uid,
    email: user.email ?? '',
    fullName: user.displayName,
    phoneNumber: user.phoneNumber,
    photoURL: user.photoURL,
    createdAt: user.metadata.creationTime ?? null,
  }
}

function createFirebaseAuthService(auth: Auth): AuthService {
  let persistenceReady: Promise<void> | null = null

  function ensurePersistence() {
    if (!persistenceReady) {
      persistenceReady = setPersistence(auth, browserLocalPersistence).catch((error: unknown) => {
        persistenceReady = null
        throw toFirebaseServiceError(error, 'Unable to enable persistent sign-in.')
      })
    }
    return persistenceReady
  }

  async function ensureProfileOrSignOut(user: User, fullName?: string) {
    try {
      await ensureUserProfile(user, fullName)
    } catch (error) {
      const profileError = toFirebaseServiceError(error, 'Unable to initialize your customer profile.')
      try {
        await signOut(auth)
      } catch {
        throw new FirebaseServiceError(
          `${profileError.message} Firebase could not clear the sign-in session; please sign out and try again later.`,
          profileError.code,
        )
      }
      throw new FirebaseServiceError(
        `${profileError.message} Your sign-in was cleared. Please try again after Firebase setup is corrected.`,
        profileError.code,
      )
    }
  }

  return {
    subscribe(onUser, onError) {
      let active = true
      let unsubscribe: (() => void) | undefined

      void ensurePersistence().then(() => {
        if (!active) {
          return
        }
        unsubscribe = onAuthStateChanged(
          auth,
          (user) => onUser(user ? mapAuthUser(user) : null),
          (error) => onError(toFirebaseServiceError(error, 'Unable to monitor Firebase Authentication state.')),
        )
      }).catch((error: unknown) => {
        if (active) {
          onError(toFirebaseServiceError(error, 'Unable to restore the saved sign-in session.'))
        }
      })

      return () => {
        active = false
        unsubscribe?.()
      }
    },

    async register(credentials) {
      try {
        await ensurePersistence()
        const result = await createUserWithEmailAndPassword(auth, credentials.email, credentials.password)
        const fullName = credentials.fullName.trim()
        await ensureProfileOrSignOut(result.user, fullName)
        return { ...mapAuthUser(result.user), fullName }
      } catch (error) {
        throw toFirebaseServiceError(error, 'Unable to create your account.')
      }
    },

    async login(credentials) {
      try {
        await ensurePersistence()
        const result = await signInWithEmailAndPassword(auth, credentials.email, credentials.password)
        await ensureProfileOrSignOut(result.user)
        return mapAuthUser(result.user)
      } catch (error) {
        throw toFirebaseServiceError(error, 'Unable to sign in.')
      }
    },

    async loginWithGoogle() {
      try {
        await ensurePersistence()
        const provider = new GoogleAuthProvider()
        const result = await signInWithPopup(auth, provider)
        await ensureProfileOrSignOut(result.user)
        return mapAuthUser(result.user)
      } catch (error) {
        throw toFirebaseServiceError(error, 'Unable to sign in with Google.')
      }
    },

    async resetPassword(email) {
      try {
        await sendPasswordResetEmail(auth, email)
      } catch (error) {
        throw toFirebaseServiceError(error, 'Unable to send password reset instructions.')
      }
    },

    async logout() {
      try {
        await signOut(auth)
      } catch (error) {
        throw toFirebaseServiceError(error, 'Unable to sign out.')
      }
    },
  }
}

export const firebaseAuthService: AuthService | undefined = firebaseAuth && firestoreDb
  ? createFirebaseAuthService(firebaseAuth)
  : undefined
