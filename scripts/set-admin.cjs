const { applicationDefault, initializeApp } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')

const firebaseProjectId = 'quietly-creation'

async function setAdminClaim() {
  const uid = process.env.ADMIN_UID?.trim()
  if (!uid) {
    throw new Error('Set ADMIN_UID to the target Firebase Authentication UID.')
  }

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: firebaseProjectId,
  })
  const auth = getAuth(app)
  const user = await auth.getUser(uid)
  const customClaims = { ...(user.customClaims ?? {}), admin: true }

  await auth.setCustomUserClaims(uid, customClaims)

  const updatedUser = await auth.getUser(uid)
  if (updatedUser.customClaims?.admin !== true) {
    throw new Error('Firebase did not return the expected admin custom claim.')
  }

  console.log(`Admin claim set successfully for UID: ${uid}`)
}

setAdminClaim().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`Admin provisioning failed: ${message}`)
  process.exitCode = 1
})
