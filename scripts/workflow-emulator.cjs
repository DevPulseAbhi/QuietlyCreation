const { randomBytes, randomUUID } = require('node:crypto')
const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const {
  initializeApp: initializeAdminApp,
} = require('firebase-admin/app')
const { getAuth: getAdminAuth } = require('firebase-admin/auth')
const { getFirestore: getAdminFirestore, Timestamp } = require('firebase-admin/firestore')
const {
  deleteApp,
  initializeApp,
} = require('firebase/app')
const {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
} = require('firebase/auth')
const {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
} = require('firebase/firestore')
const {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} = require('firebase/functions')

const projectId = 'demo-quietly-creation'
const appConfig = {
  apiKey: 'demo-api-key',
  authDomain: `${projectId}.firebaseapp.com`,
  projectId,
  appId: '1:123456789:web:quietly-test',
}
let adminApp
let adminAuth
let adminDb
let customerApp
let customerAuth
let customerDb
let customerFunctions
let otherCustomerApp
let otherCustomerAuth
let otherCustomerDb
let adminClientApp
let adminClientAuth
let adminFunctions

function futureIndiaDate(daysAhead) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type) => parts.find((item) => item.type === type)?.value
  const today = `${part('year')}-${part('month')}-${part('day')}`
  const date = new Date(`${today}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + daysAhead)
  return date.toISOString().slice(0, 10)
}

function weekdayFor(date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' })
    .format(new Date(`${date}T00:00:00.000Z`))
    .toLowerCase()
}

function newBookingId() {
  return randomBytes(10).toString('hex')
}

async function createClientApp(name, admin = false) {
  const app = initializeApp(appConfig, name)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const firestore = getFirestore(app)
  connectFirestoreEmulator(firestore, '127.0.0.1', 8080)
  const functions = getFunctions(app, 'asia-south1')
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)

  const email = `${name}@example.com`
  const password = 'quietly-test-password'
  if (admin) {
    await adminAuth.createUser({ uid: name, email, password })
    await adminAuth.setCustomUserClaims(name, { admin: true })
    await signInWithEmailAndPassword(auth, email, password)
    await auth.currentUser.getIdToken(true)
  } else {
    await createUserWithEmailAndPassword(auth, email, password)
  }
  return { app, auth, firestore, functions }
}

function bookingPayload(bookingId, requestToken, date, preferredTime) {
  return {
    bookingId,
    requestToken,
    serviceId: 'nail-art',
    customerName: 'Customer Example',
    customerPhone: '8194018002',
    appointmentDate: date,
    preferredTime,
    homeVisitAddress: {
      addressLine: 'House 15, Main Road',
      locality: 'More Khurd',
      city: 'Meerut',
      pincode: '250404',
      landmark: null,
    },
    specialInstructions: '',
    referenceImagePath: null,
  }
}

before(async () => {
  adminApp = initializeAdminApp({ projectId }, 'workflow-test-admin')
  adminAuth = getAdminAuth(adminApp)
  adminDb = getAdminFirestore(adminApp)

  customerApp = await createClientApp('workflow-customer')
  customerAuth = customerApp.auth
  customerDb = customerApp.firestore
  customerFunctions = customerApp.functions
  otherCustomerApp = await createClientApp('workflow-other-customer')
  otherCustomerAuth = otherCustomerApp.auth
  otherCustomerDb = otherCustomerApp.firestore
  adminClientApp = await createClientApp('workflow-admin', true)
  adminClientAuth = adminClientApp.auth
  adminFunctions = adminClientApp.functions

  const date = futureIndiaDate(4)
  const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  await adminDb.collection('services').doc('nail-art').set({
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Nail Art',
    description: 'Creative nail art and personalized designs.',
    durationMinutes: 60,
    price: { amount: 1500, currency: 'INR' },
    coverImageURL: '/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg',
    isPublished: true,
    sortOrder: 0,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  })
  await adminDb.collection('settings').doc('public').set({
    isPublished: true,
    displayName: 'Quietly Creation',
    contactPerson: 'Srishti Deshwal',
    phone: '8194018002',
    email: 'srishtideshwal99@gmail.com',
    businessHours: Object.fromEntries(weekdays.map((day) => [day, '09:00-17:00'])),
    availableTimes: [],
    unavailableDates: [],
    serviceAreas: [{ locality: 'More Khurd', city: 'Meerut', pincodes: ['250404'] }],
    isBookingOpen: true,
    updatedAt: Timestamp.now(),
  })
  await adminDb.collection('workflowTest').doc('date').set({ date })
})

after(async () => {
  await Promise.all([
    customerApp ? deleteApp(customerApp.app) : Promise.resolve(),
    otherCustomerApp ? deleteApp(otherCustomerApp.app) : Promise.resolve(),
    adminClientApp ? deleteApp(adminClientApp.app) : Promise.resolve(),
  ])
  await adminApp?.delete()
})

test('booking requests fail closed when public business settings are missing', async () => {
  const settingsRef = adminDb.collection('settings').doc('public')
  const originalSettings = (await settingsRef.get()).data()
  await settingsRef.delete()

  try {
    const request = httpsCallable(customerFunctions, 'createBookingRequest')
    const bookingId = newBookingId()
    await assert.rejects(
      () => request(bookingPayload(bookingId, randomUUID(), futureIndiaDate(5), '10:00')),
      (error) => error.code === 'functions/failed-precondition'
        && error.message.includes('Published business settings are required'),
    )
    assert.equal((await adminDb.collection('bookings').doc(bookingId).get()).exists, false)
  } finally {
    await settingsRef.set(originalSettings)
  }
})

test('authenticated customer requests, admin lifecycle, conflict checks, payment and ownership rules', async () => {
  const dateSnapshot = await adminDb.collection('workflowTest').doc('date').get()
  const date = dateSnapshot.data().date
  const request = httpsCallable(customerFunctions, 'createBookingRequest')
  const firstId = newBookingId()
  const firstRequest = bookingPayload(firstId, randomUUID(), date, '10:00')
  const firstResult = await request(firstRequest)
  assert.equal(firstResult.data.bookingId, firstId)
  assert.equal(firstResult.data.priceSnapshot.amount, 1500)
  assert.equal(firstResult.data.priceSnapshot.currency, 'INR')
  assert.equal(firstResult.data.idempotent, false)

  const retryResult = await request(firstRequest)
  assert.equal(retryResult.data.idempotent, true)
  await assert.rejects(
    () => request({ ...firstRequest, customerName: 'Different Customer' }),
    (error) => error.code === 'functions/failed-precondition',
  )

  const firstBooking = await adminDb.collection('bookings').doc(firstId).get()
  assert.equal(firstBooking.data().status, 'pending')
  assert.deepEqual(firstBooking.data().servicePriceSnapshot, { amount: 1500, currency: 'INR' })
  assert.equal(firstBooking.data().durationMinutesSnapshot, 60)
  assert.equal(firstBooking.data().paymentStatus, 'unpaid')

  await assert.rejects(
    () => getDoc(doc(otherCustomerDb, 'bookings', firstId)),
  )
  assert.equal((await getDoc(doc(customerDb, 'bookings', firstId))).data().status, 'pending')
  await assert.rejects(
    () => httpsCallable(customerFunctions, 'updateBookingStatus')({
      bookingId: firstId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '10:00',
    }),
    (error) => error.code === 'functions/permission-denied',
  )

  const createSecond = httpsCallable(customerFunctions, 'createBookingRequest')
  const secondId = newBookingId()
  await createSecond(bookingPayload(secondId, randomUUID(), date, '11:00'))

  const adminAction = httpsCallable(adminFunctions, 'updateBookingStatus')
  const firstConfirmation = await adminAction({
    bookingId: firstId,
    action: 'confirm',
    confirmedDate: date,
    confirmedTime: '10:00',
  })
  assert.equal(firstConfirmation.data.status, 'confirmed')
  await assert.rejects(
    () => adminAction({
      bookingId: secondId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '10:30',
    }),
    (error) => error.code === 'functions/already-exists',
  )

  const secondRejection = await adminAction({
    bookingId: secondId,
    action: 'reject',
    reason: 'The requested time is no longer available.',
  })
  assert.equal(secondRejection.data.status, 'rejected')
  assert.equal((await adminDb.collection('bookings').doc(secondId).get()).data().rejectionReason,
    'The requested time is no longer available.')

  const started = await adminAction({ bookingId: firstId, action: 'in_progress' })
  assert.equal(started.data.status, 'in_progress')
  const completed = await adminAction({ bookingId: firstId, action: 'complete' })
  assert.equal(completed.data.status, 'completed')

  const paymentAction = httpsCallable(adminFunctions, 'recordOfflinePayment')
  await assert.rejects(
    () => paymentAction({ bookingId: firstId, action: 'record_payment', amount: 1499, method: 'UPI' }),
    (error) => error.code === 'functions/failed-precondition',
  )
  const payment = await paymentAction({
    bookingId: firstId,
    action: 'record_payment',
    amount: 1500,
    method: 'UPI',
    reference: 'test-reference',
  })
  assert.equal(payment.data.status, 'paid')
  assert.equal((await adminDb.collection('bookings').doc(firstId).get()).data().paymentStatus, 'paid')
  const refund = await paymentAction({ bookingId: firstId, action: 'record_refund' })
  assert.equal(refund.data.status, 'refunded')
  assert.equal((await adminDb.collection('bookings').doc(firstId).get()).data().paymentStatus, 'refunded')

  await adminClientAuth.signOut()
  await customerAuth.signOut()
  await otherCustomerAuth.signOut()
})
