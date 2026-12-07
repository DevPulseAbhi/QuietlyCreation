import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

type ServiceAccountFields = {
  project_id?: string
  client_email?: string
  private_key?: string
}

function getAdminApp() {
  const existing = getApps().find((app) => app.name === '[DEFAULT]')
  if (existing) {
    return existing
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim()
  const usingEmulators = Boolean(
    process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST,
  )
  if (usingEmulators) {
    return initializeApp({ projectId: projectId || 'demo-quietly-creation' })
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!rawServiceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is required for server-side Firebase access.')
  }

  let serviceAccount: ServiceAccountFields
  try {
    serviceAccount = JSON.parse(rawServiceAccount) as ServiceAccountFields
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.')
  }

  const accountProjectId = serviceAccount.project_id
  const resolvedProjectId = projectId || accountProjectId
  if (!resolvedProjectId || !serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error('The Firebase service account must contain project_id, client_email, and private_key.')
  }
  if (accountProjectId && projectId && accountProjectId !== projectId) {
    throw new Error('FIREBASE_PROJECT_ID does not match the Firebase service account project.')
  }

  return initializeApp({
    credential: cert({
      projectId: resolvedProjectId,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key.replace(/\\n/g, '\n'),
    }),
    projectId: resolvedProjectId,
  })
}

export function getAdminAuth() {
  return getAuth(getAdminApp())
}

export function getAdminFirestore() {
  return getFirestore(getAdminApp())
}
