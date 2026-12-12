import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { deleteApp, initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  getFirestore,
} from 'firebase/firestore'
import createBookingHandler from '../bookings/create.js'
import statusBookingHandler from '../bookings/status.js'
import paymentBookingHandler from '../bookings/payment.js'
import reviewSubmitHandler from '../reviews/submit.js'
import reviewListHandler from '../reviews/list.js'
import { getAdminAuth, getAdminFirestore } from './firebaseAdmin.js'
import type { ApiRequest, ApiResponse } from './http.js'

const isEmulatorRun = Boolean(
  process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST,
)

const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-quietly-creation'
const appConfig = {
  apiKey: 'demo-api-key',
  authDomain: `${projectId}.firebaseapp.com`,
  projectId,
  appId: '1:123456789:web:quietly-vercel-api-test',
}

type TestResponse = ApiResponse & {
  statusCode: number
  body: unknown
  headers: Record<string, string>
}

function responseStub(): TestResponse {
  const response: TestResponse = {
    statusCode: 0,
    body: null,
    headers: {},
    setHeader(name, value) {
      response.headers[name] = value
    },
    status(code) {
      response.statusCode = code
      return response
    },
    json(body) {
      response.body = body
    },
  }
  return response
}

async function invoke(
  handler: (request: ApiRequest, response: ApiResponse) => Promise<void>,
  token: string | null,
  body: unknown,
  method = 'POST',
) {
  const response = responseStub()
  await handler({
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body,
  }, response)
  return response
}

function futureDate(daysAhead: number) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  const today = `${part('year')}-${part('month')}-${part('day')}`
  const date = new Date(`${today}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + daysAhead)
  return date.toISOString().slice(0, 10)
}

function bookingPayload(bookingId: string, date: string, preferredTime = '10:00') {
  return {
    bookingId,
    requestToken: `test-request-${bookingId}`,
    serviceIds: ['nail-art'],
    paymentMethod: 'pay_after_service',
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

function responseBody(response: TestResponse) {
  return response.body as Record<string, unknown>
}

describe.skipIf(!isEmulatorRun)('Vercel booking API integration', () => {
  let customerApp: ReturnType<typeof initializeApp>
  let customerToken = ''
  let adminApp: ReturnType<typeof initializeApp>
  let adminToken = ''
  let adminDb: ReturnType<typeof getAdminFirestore>

  beforeAll(async () => {
    process.env.FIREBASE_PROJECT_ID = projectId
    process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099'
    process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080'
    const adminAuth = getAdminAuth()
    adminDb = getAdminFirestore()

    customerApp = initializeApp(appConfig, 'vercel-api-customer')
    const customerAuth = getAuth(customerApp)
    connectAuthEmulator(customerAuth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(getFirestore(customerApp), '127.0.0.1', 8080)
    await adminAuth.createUser({
      uid: 'vercel-api-customer',
      email: 'customer@example.com',
      password: 'quietly-test-password',
    })
    await signInWithEmailAndPassword(customerAuth, 'customer@example.com', 'quietly-test-password')
    customerToken = await customerAuth.currentUser!.getIdToken(true)

    adminApp = initializeApp(appConfig, 'vercel-api-admin')
    const adminClientAuth = getAuth(adminApp)
    connectAuthEmulator(adminClientAuth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(getFirestore(adminApp), '127.0.0.1', 8080)
    await adminAuth.createUser({
      uid: 'vercel-api-admin',
      email: 'admin@example.com',
      password: 'quietly-test-password',
    })
    await adminAuth.setCustomUserClaims('vercel-api-admin', { admin: true })
    await signInWithEmailAndPassword(adminClientAuth, 'admin@example.com', 'quietly-test-password')
    adminToken = await adminClientAuth.currentUser!.getIdToken(true)

    const weekDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    await adminDb.collection('services').doc('nail-art').set({
      categoryId: 'beauty-services',
      categoryName: 'Beauty Services',
      name: 'Nail Art',
      description: 'Creative nail art and personalized designs.',
      durationMinutes: 60,
      price: { amount: 1500, currency: 'INR' },
      coverImageURL: null,
      isPublished: true,
      sortOrder: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await adminDb.collection('services').doc('draft-service').set({
      categoryId: 'beauty-services',
      categoryName: 'Beauty Services',
      name: 'Draft service',
      description: 'Not published for booking.',
      durationMinutes: 60,
      price: { amount: 1000, currency: 'INR' },
      coverImageURL: null,
      isPublished: false,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await adminDb.collection('services').doc('facial').set({
      categoryId: 'skin-glow',
      categoryName: 'Skin & Glow',
      name: 'Facial',
      description: 'A facial treatment.',
      durationMinutes: 45,
      price: { amount: 900, currency: 'INR' },
      coverImageURL: null,
      isPublished: true,
      sortOrder: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await adminDb.collection('settings').doc('public').set({
      isPublished: true,
      displayName: 'Quietly Creation',
      contactPerson: 'Quietly Creation',
      phone: '',
      email: 'admin@example.com',
      businessHours: Object.fromEntries(weekDays.map((day) => [day, '00:00-23:59'])),
      availableTimes: [],
      unavailableDates: [],
      serviceAreas: [{ locality: 'More Khurd', city: 'Meerut', pincodes: ['250404'] }],
      unavailableTimes: [],
      travelBufferMinutes: 120,
      isBookingOpen: true,
      updatedAt: new Date(),
    })
  })

  afterAll(async () => {
    if (customerApp) await deleteApp(customerApp)
    if (adminApp) await deleteApp(adminApp)
  })

  it('authenticates customers/admins and runs booking, approval, buffer, payment and refund flows', async () => {
    const noToken = await invoke(createBookingHandler, null, {})
    expect(noToken.statusCode).toBe(401)
    const wrongMethod = await invoke(createBookingHandler, customerToken, {}, 'GET')
    expect(wrongMethod.statusCode).toBe(405)

    const invalidService = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('iiiiiiiiiiiiiiiiiiii', futureDate(4)),
      serviceId: 'missing-service',
    })
    expect(invalidService.statusCode).toBe(409)
    const unpublishedService = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('llllllllllllllllllll', futureDate(4)),
      serviceId: 'draft-service',
    })
    expect(unpublishedService.statusCode).toBe(409)
    const invalidSelection = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('nnnnnnnnnnnnnnnnnnnn', futureDate(4)),
      serviceIds: ['nail-art', 'draft-service'],
    })
    expect(invalidSelection.statusCode).toBe(409)
    const missingAddress = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('jjjjjjjjjjjjjjjjjjjj', futureDate(4)),
      homeVisitAddress: null,
    })
    expect(missingAddress.statusCode).toBe(400)
    const invalidDate = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('kkkkkkkkkkkkkkkkkkkk', futureDate(4)),
      appointmentDate: '2030-02-30',
    })
    expect(invalidDate.statusCode).toBe(400)
    const invalidTime = await invoke(createBookingHandler, customerToken, {
      ...bookingPayload('mmmmmmmmmmmmmmmmmmmm', futureDate(4)),
      preferredTime: '25:90',
    })
    expect(invalidTime.statusCode).toBe(400)

    const date = futureDate(5)
    const first = bookingPayload('aaaaaaaaaaaaaaaaaaaa', date)
    const created = await invoke(createBookingHandler, customerToken, first)
    expect(created.statusCode).toBe(200)
    expect(responseBody(created)).toMatchObject({
      bookingId: first.bookingId,
      priceSnapshot: { amount: 1500, currency: 'INR' },
      idempotent: false,
    })
    const savedBooking = (await adminDb.collection('bookings').doc(first.bookingId).get()).data()
    expect(savedBooking).toMatchObject({
      paymentMethod: 'pay_after_service',
      paymentStatus: 'unpaid',
      serviceIds: ['nail-art'],
      serviceName: 'Nail Art',
      durationMinutesSnapshot: 60,
    })
    const repeated = await invoke(createBookingHandler, customerToken, first)
    expect(responseBody(repeated).idempotent).toBe(true)
    const changedDuplicate = await invoke(createBookingHandler, customerToken, {
      ...first,
      customerName: 'Changed Name',
    })
    expect(changedDuplicate.statusCode).toBe(409)
    expect((await adminDb.collection('bookings').doc(first.bookingId).get()).data()?.status).toBe('pending')
    const multi = bookingPayload('oooooooooooooooooooo', futureDate(6), '10:00')
    const multiCreated = await invoke(createBookingHandler, customerToken, { ...multi, serviceIds: ['nail-art', 'facial'] })
    expect(multiCreated.statusCode).toBe(200)
    expect(responseBody(multiCreated).priceSnapshot).toEqual({ amount: 2400, currency: 'INR' })
    expect((await adminDb.collection('bookings').doc(multi.bookingId).get()).data()).toMatchObject({
      serviceName: 'Nail Art + Facial',
      serviceIds: ['nail-art', 'facial'],
      durationMinutesSnapshot: 105,
      servicesSnapshot: [
        { serviceId: 'nail-art', serviceName: 'Nail Art', durationMinutesSnapshot: 60 },
        { serviceId: 'facial', serviceName: 'Facial', durationMinutesSnapshot: 45 },
      ],
      servicePriceSnapshot: { amount: 2400, currency: 'INR' },
    })
    expect((await invoke(reviewSubmitHandler, customerToken, {
      bookingId: first.bookingId, rating: 5, title: '', text: 'A pending booking cannot be reviewed.',
    })).statusCode).toBe(412)
    await adminDb.collection('bookings').doc('other-customer-completed-booking').set({ customerId: 'another-customer', status: 'completed', serviceName: 'Nail Art' })
    expect((await invoke(reviewSubmitHandler, customerToken, {
      bookingId: 'other-customer-completed-booking', rating: 5, title: '', text: 'Not my booking.',
    })).statusCode).toBe(404)

    const customerAdminAction = await invoke(statusBookingHandler, customerToken, {
      bookingId: first.bookingId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '10:00',
    })
    expect(customerAdminAction.statusCode).toBe(403)
    expect((await invoke(statusBookingHandler, null, { bookingId: first.bookingId, action: 'reject', reason: 'No access' })).statusCode).toBe(401)

    const confirmed = await invoke(statusBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '10:00',
    })
    expect(confirmed.statusCode).toBe(200)
    expect(responseBody(confirmed).status).toBe('confirmed')

    const buffered = bookingPayload('bbbbbbbbbbbbbbbbbbbb', date, '12:59')
    expect((await invoke(createBookingHandler, customerToken, buffered)).statusCode).toBe(200)
    const tooSoon = await invoke(statusBookingHandler, adminToken, {
      bookingId: buffered.bookingId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '12:59',
    })
    expect(tooSoon.statusCode).toBe(409)
    expect(responseBody(tooSoon)).toMatchObject({
      error: { code: 'already-exists' },
    })
    const twoHoursLater = await invoke(statusBookingHandler, adminToken, {
      bookingId: buffered.bookingId,
      action: 'confirm',
      confirmedDate: date,
      confirmedTime: '13:00',
    })
    expect(twoHoursLater.statusCode).toBe(200)

    const lateDate = futureDate(6)
    const late = bookingPayload('cccccccccccccccccccc', lateDate, '22:00')
    await invoke(createBookingHandler, customerToken, late)
    const lateConfirmed = await invoke(statusBookingHandler, adminToken, {
      bookingId: late.bookingId,
      action: 'confirm',
      confirmedDate: lateDate,
      confirmedTime: '22:00',
    })
    expect(lateConfirmed.statusCode).toBe(200)

    const nextDate = futureDate(7)
    const early = bookingPayload('dddddddddddddddddddd', nextDate, '00:59')
    await invoke(createBookingHandler, customerToken, early)
    const crossMidnightConflict = await invoke(statusBookingHandler, adminToken, {
      bookingId: early.bookingId,
      action: 'confirm',
      confirmedDate: nextDate,
      confirmedTime: '00:59',
    })
    expect(crossMidnightConflict.statusCode).toBe(409)
    const crossMidnightBuffered = await invoke(statusBookingHandler, adminToken, {
      bookingId: early.bookingId,
      action: 'confirm',
      confirmedDate: nextDate,
      confirmedTime: '01:00',
    })
    expect(crossMidnightBuffered.statusCode).toBe(200)

    const simultaneousDate = futureDate(8)
    const simultaneous = [
      bookingPayload('eeeeeeeeeeeeeeeeeeee', simultaneousDate),
      bookingPayload('ffffffffffffffffffff', simultaneousDate),
    ]
    await Promise.all(simultaneous.map((booking) => invoke(createBookingHandler, customerToken, booking)))
    const simultaneousResults = await Promise.all(simultaneous.map((booking) => invoke(
      statusBookingHandler,
      adminToken,
      {
        bookingId: booking.bookingId,
        action: 'confirm',
        confirmedDate: simultaneousDate,
        confirmedTime: '09:00',
      },
    )))
    expect(simultaneousResults.map((result) => result.statusCode).sort()).toEqual([200, 409])

    const adminDate = futureDate(9)
    const rejected = bookingPayload('gggggggggggggggggggg', adminDate)
    const cancelled = bookingPayload('hhhhhhhhhhhhhhhhhhhh', adminDate)
    await Promise.all([
      invoke(createBookingHandler, customerToken, rejected),
      invoke(createBookingHandler, customerToken, cancelled),
    ])
    const rejection = await invoke(statusBookingHandler, adminToken, {
      bookingId: rejected.bookingId,
      action: 'reject',
      reason: 'The requested time is unavailable.',
    })
    expect(rejection.statusCode).toBe(200)
    expect((await adminDb.collection('bookings').doc(rejected.bookingId).get()).data()?.status).toBe('rejected')

    await invoke(statusBookingHandler, adminToken, {
      bookingId: cancelled.bookingId,
      action: 'confirm',
      confirmedDate: adminDate,
      confirmedTime: '15:00',
    })
    const cancellation = await invoke(statusBookingHandler, adminToken, {
      bookingId: cancelled.bookingId,
      action: 'cancel',
      reason: 'The customer cancelled the visit.',
    })
    expect(cancellation.statusCode).toBe(200)
    expect((await adminDb.collection('bookings').doc(cancelled.bookingId).get()).data()?.status).toBe('cancelled')

    const started = await invoke(statusBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'in_progress',
    })
    expect(responseBody(started).status).toBe('in_progress')
    const completed = await invoke(statusBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'complete',
    })
    expect(responseBody(completed).status).toBe('completed')

    const submittedReview = await invoke(reviewSubmitHandler, customerToken, {
      bookingId: first.bookingId, rating: 5, title: 'A lovely visit', text: 'I felt comfortable and cared for.', imagePaths: [],
      customerId: 'forged-customer-id',
    })
    expect(submittedReview.statusCode).toBe(400)
    const validReview = await invoke(reviewSubmitHandler, customerToken, {
      bookingId: first.bookingId, rating: 5, title: 'A lovely visit', text: 'I felt comfortable and cared for.', imagePaths: [],
    })
    expect(validReview.statusCode).toBe(200)
    expect(responseBody(validReview)).toMatchObject({ bookingId: first.bookingId, status: 'pending' })
    expect((await adminDb.collection('reviews').doc(first.bookingId).get()).data()).toMatchObject({
      bookingId: first.bookingId,
      customerId: 'vercel-api-customer',
      serviceId: 'nail-art',
      serviceName: 'Nail Art',
      status: 'pending',
      verifiedBooking: true,
    })
    expect((await invoke(reviewSubmitHandler, customerToken, {
      bookingId: first.bookingId, rating: 4, title: '', text: 'A duplicate review.', imagePaths: [],
    })).statusCode).toBe(409)
    await adminDb.collection('reviews').doc(first.bookingId).update({ status: 'approved' })
    const publicReviews = await invoke(reviewListHandler, null, undefined, 'GET')
    expect(publicReviews.statusCode).toBe(200)
    expect(responseBody(publicReviews).reviews).toEqual([expect.objectContaining({
      rating: 5, title: 'A lovely visit', serviceName: 'Nail Art', verifiedBooking: true,
    })])
    expect(JSON.stringify(responseBody(publicReviews))).not.toContain('customerId')
    expect(JSON.stringify(responseBody(publicReviews))).not.toContain(first.bookingId)

    const payment = await invoke(paymentBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'record_payment',
      amount: 1500,
      method: 'UPI',
    })
    expect(payment.statusCode).toBe(200)
    expect((await invoke(paymentBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'record_payment',
      amount: 1,
      method: 'Cash',
    })).statusCode).toBe(409)
    expect((await invoke(paymentBookingHandler, customerToken, {
      bookingId: first.bookingId,
      action: 'record_refund',
    })).statusCode).toBe(403)
    expect((await adminDb.collection('bookings').doc(first.bookingId).get()).data()?.paymentStatus).toBe('paid')
    const refund = await invoke(paymentBookingHandler, adminToken, {
      bookingId: first.bookingId,
      action: 'record_refund',
    })
    expect(refund.statusCode).toBe(200)
    expect((await adminDb.collection('bookings').doc(first.bookingId).get()).data()?.paymentStatus).toBe('refunded')
  }, 30000)
})
