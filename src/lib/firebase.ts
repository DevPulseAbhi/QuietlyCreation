import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseOptions: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const missingFirebaseEnvironmentVariables = [
  ['VITE_FIREBASE_API_KEY', firebaseOptions.apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', firebaseOptions.authDomain],
  ['VITE_FIREBASE_PROJECT_ID', firebaseOptions.projectId],
  ['VITE_FIREBASE_STORAGE_BUCKET', firebaseOptions.storageBucket],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseOptions.messagingSenderId],
  ['VITE_FIREBASE_APP_ID', firebaseOptions.appId],
].filter(([, value]) => !value?.trim()).map(([name]) => name)

export const isFirebaseConfigured = missingFirebaseEnvironmentVariables.length === 0

export const firebaseApp = isFirebaseConfigured
  ? getApps().some((app) => app.name === '[DEFAULT]')
    ? getApp()
    : initializeApp(firebaseOptions)
  : null

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null
export const firestoreDb = firebaseApp ? getFirestore(firebaseApp) : null
export const firebaseStorage = firebaseApp ? getStorage(firebaseApp) : null
