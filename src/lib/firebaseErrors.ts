const firebaseErrorMessages: Record<string, string> = {
  'auth/account-exists-with-different-credential': 'An account already exists for this email with a different sign-in method.',
  'auth/email-already-in-use': 'An account already exists for this email. Please sign in instead.',
  'auth/invalid-credential': 'The email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/invalid-login-credentials': 'The email or password is incorrect.',
  'auth/network-request-failed': 'Unable to reach Firebase. Check your connection and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
  'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
  'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
  'auth/too-many-requests': 'Too many attempts were made. Please wait and try again.',
  'auth/unauthorized-domain': 'This website domain is not authorized in Firebase Authentication.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/user-not-found': 'The email or password is incorrect.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/wrong-password': 'The email or password is incorrect.',
  'permission-denied': 'Firebase denied this request. Check the deployed Firestore rules and your account permissions.',
  'unavailable': 'Firestore is temporarily unavailable. Check your connection and try again.',
  'firestore/permission-denied': 'Firebase denied this request. Check the deployed Firestore security rules and your account permissions.',
  'firestore/unavailable': 'Firestore is temporarily unavailable. Check your connection and try again.',
  'storage/bucket-not-found': 'The Firebase Storage bucket does not exist. Create the project default bucket in Firebase Console and verify VITE_FIREBASE_STORAGE_BUCKET matches it.',
  'storage/unauthorized': 'Firebase Storage denied this operation. Verify the signed-in account and the deployed Storage rules.',
  'storage/unknown': 'Firebase Storage could not complete this upload. Confirm Storage is initialized, its default bucket exists and matches VITE_FIREBASE_STORAGE_BUCKET, and the Storage rules are deployed.',
}

export class FirebaseServiceError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
    this.name = 'FirebaseServiceError'
  }
}

export function getFirebaseErrorMessage(error: unknown, fallback: string) {
  if (error instanceof FirebaseServiceError) {
    return error.message
  }

  const code = getFirebaseErrorCode(error)
  if (code && firebaseErrorMessages[code]) {
    return firebaseErrorMessages[code]
  }
  return error instanceof Error && error.message ? error.message : fallback
}

export function getFirebaseErrorCode(error: unknown) {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined
  }

  return typeof error.code === 'string' ? error.code : undefined
}

export function toFirebaseServiceError(error: unknown, fallback: string) {
  if (error instanceof FirebaseServiceError) {
    return error
  }

  const code = getFirebaseErrorCode(error)
  return new FirebaseServiceError(getFirebaseErrorMessage(error, fallback), code)
}
