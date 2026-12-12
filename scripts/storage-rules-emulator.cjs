const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const { assertFails, assertSucceeds, initializeTestEnvironment } = require('@firebase/rules-unit-testing')
const { getBytes, ref, uploadBytes } = require('firebase/storage')
const { doc, setDoc } = require('firebase/firestore')

const projectId = 'demo-quietly-creation'
const path = 'booking-references/customer-1/abcdefghijklmnopqrst/reference'
let environment

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  })
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'bookings', 'completed-review-booking'), { customerId: 'customer-1', status: 'completed' })
    await setDoc(doc(db, 'bookings', 'pending-review-booking'), { customerId: 'customer-1', status: 'pending' })
    await uploadBytes(ref(context.storage(), path), new Blob(['reference'], { type: 'image/jpeg' }))
  })
})

test('review image uploads require the completed booking owner and are closed after submission', async () => {
  const ownerEnvironment = environment.authenticatedContext('customer-1')
  const otherCustomer = environment.authenticatedContext('customer-2')
  const completedPath = 'customer-reviews/customer-1/completed-review-booking/0-photo.jpg'
  const pendingPath = 'customer-reviews/customer-1/pending-review-booking/0-photo.jpg'
  const completedImage = new Blob(['review image'], { type: 'image/jpeg' })

  await assertSucceeds(uploadBytes(ref(ownerEnvironment.storage(), completedPath), completedImage))
  await assertFails(uploadBytes(ref(otherCustomer.storage(), 'customer-reviews/customer-1/completed-review-booking/1-other.jpg'), completedImage))
  await assertFails(uploadBytes(ref(ownerEnvironment.storage(), pendingPath), completedImage))

  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'reviews', 'completed-review-booking'), {
      bookingId: 'completed-review-booking', customerId: 'customer-1', status: 'pending',
    })
  })
  await assertFails(uploadBytes(ref(ownerEnvironment.storage(), 'customer-reviews/customer-1/completed-review-booking/1-after-submit.jpg'), completedImage))
})

after(async () => {
  await environment?.cleanup()
})

test('reference image reads stay owner or admin scoped', async () => {
  const owner = environment.authenticatedContext('customer-1').storage()
  const otherCustomer = environment.authenticatedContext('customer-2').storage()
  const admin = environment.authenticatedContext('admin-1', { admin: true }).storage()
  const anonymous = environment.unauthenticatedContext().storage()

  assert.equal((await assertSucceeds(getBytes(ref(owner, path)))).byteLength, 9)
  assert.equal((await assertSucceeds(getBytes(ref(admin, path)))).byteLength, 9)
  await assertFails(getBytes(ref(otherCustomer, path)))
  await assertFails(getBytes(ref(anonymous, path)))
})
