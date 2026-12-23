import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase-admin/firestore'
import { createHash } from 'node:crypto'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import {
  addressMatchesServiceArea,
  assertBookingTransition,
  indiaDateKey,
  isValidDateKey,
  isValidTimeKey,
  isWithinConfiguredHours,
  makeReservation,
  minutesAfterMidnight,
  reservationsConflict,
  type BookingAction,
  type BookingReservation,
  type BookingStatus,
  type HomeVisitAddress,
  type HomeVisitServiceArea,
} from './bookingLogic'
import { db } from './firebaseAdmin'

type Data = DocumentData

type BusinessSettings = {
  isBookingOpen: boolean
  businessHours: Record<string, string>
  unavailableDates: string[]
  unavailableTimes: string[]
  serviceAreas: HomeVisitServiceArea[]
  travelBufferMinutes: number
}

function asData(value: unknown, label: string): Data {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpsError('invalid-argument', `${label} must be an object.`)
  }
  return value as Data
}

function requireKeys(data: Data, required: string[], allowed: string[], label: string) {
  const keys = Object.keys(data)
  if (required.some((key) => !(key in data)) || keys.some((key) => !allowed.includes(key))) {
    throw new HttpsError('invalid-argument', `${label} contains missing or unsupported fields.`)
  }
}

function stringField(data: Data, key: string, maximumLength: number, minimumLength = 1) {
  const value = data[key]
  if (typeof value !== 'string' || value.trim().length < minimumLength || value.length > maximumLength) {
    throw new HttpsError('invalid-argument', `${key} must contain ${minimumLength} to ${maximumLength} characters.`)
  }
  return value.trim()
}

function requireCustomer(request: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in to submit a booking request.')
  }
  const email = request.auth.token.email
  if (typeof email !== 'string' || !email.includes('@')) {
    throw new HttpsError('failed-precondition', 'A valid email address is required on your signed-in account.')
  }
  return { uid: request.auth.uid, email }
}

function requireAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in to manage bookings.')
  }
  if (request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'An administrator account is required for this action.')
  }
  return request.auth.uid
}

function parseAddress(value: unknown): HomeVisitAddress {
  const data = asData(value, 'Home-visit address')
  requireKeys(data, ['addressLine', 'locality', 'city', 'pincode', 'landmark'],
    ['addressLine', 'locality', 'city', 'pincode', 'landmark'], 'Home-visit address')
  const address = {
    addressLine: stringField(data, 'addressLine', 200, 5),
    locality: stringField(data, 'locality', 100, 2),
    city: stringField(data, 'city', 100, 2),
    pincode: stringField(data, 'pincode', 6, 6),
    landmark: data.landmark === null ? null : stringField(data, 'landmark', 100),
  }
  if (!/^\d{6}$/.test(address.pincode)) {
    throw new HttpsError('invalid-argument', 'Pincode must contain exactly six digits.')
  }
  return address
}

function parseServiceAreas(value: unknown): HomeVisitServiceArea[] {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value) || value.length > 200) {
    throw new HttpsError('failed-precondition', 'Configured service areas are invalid.')
  }
  return value.map((item) => {
    const data = asData(item, 'Service area')
    if (Object.keys(data).some((key) => !['locality', 'city', 'pincodes'].includes(key))) {
      throw new HttpsError('failed-precondition', 'A configured service area contains unsupported fields.')
    }
    const locality = stringField(data, 'locality', 100, 2)
    const city = stringField(data, 'city', 100, 2)
    if (!Array.isArray(data.pincodes) || data.pincodes.length === 0
      || data.pincodes.length > 100
      || data.pincodes.some((pincode) => typeof pincode !== 'string' || !/^\d{6}$/.test(pincode))) {
      throw new HttpsError('failed-precondition', 'A configured service area has invalid pincodes.')
    }
    return { locality, city, pincodes: data.pincodes }
  })
}

function parseSettings(value: Data | undefined): BusinessSettings {
  if (!value) {
    return { isBookingOpen: true, businessHours: {}, unavailableDates: [], unavailableTimes: [], serviceAreas: [], travelBufferMinutes: 180 }
  }
  const rawHours = value.businessHours ?? {}
  if (typeof rawHours !== 'object' || rawHours === null || Array.isArray(rawHours)) {
    throw new HttpsError('failed-precondition', 'Configured business hours are invalid.')
  }
  const businessHours: Record<string, string> = {}
  for (const [day, hours] of Object.entries(rawHours)) {
    if (!['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].includes(day)
      || typeof hours !== 'string') {
      throw new HttpsError('failed-precondition', 'Configured business hours contain invalid values.')
    }
    businessHours[day] = hours
  }
  const unavailableDates = value.unavailableDates ?? []
  if (!Array.isArray(unavailableDates)
    || unavailableDates.some((date) => typeof date !== 'string' || !isValidDateKey(date))) {
    throw new HttpsError('failed-precondition', 'Configured unavailable dates are invalid.')
  }
  const unavailableTimes = value.unavailableTimes ?? []
  if (!Array.isArray(unavailableTimes) || unavailableTimes.some((time) => typeof time !== 'string'
    || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time)
    || !isValidDateKey(time.slice(0, 10)) || !isValidTimeKey(time.slice(11)))) {
    throw new HttpsError('failed-precondition', 'Configured unavailable times are invalid.')
  }
  const storedBuffer = value.travelBufferMinutes ?? 180
  if (!Number.isInteger(storedBuffer) || storedBuffer < 0 || storedBuffer > 1440) {
    throw new HttpsError('failed-precondition', 'Configured appointment buffer is invalid.')
  }
  const travelBufferMinutes = Math.max(180, storedBuffer)
  if (value.isBookingOpen !== undefined && typeof value.isBookingOpen !== 'boolean') {
    throw new HttpsError('failed-precondition', 'The booking request setting is invalid.')
  }
  return {
    isBookingOpen: value.isBookingOpen !== false,
    businessHours,
    unavailableDates,
    unavailableTimes,
    serviceAreas: parseServiceAreas(value.serviceAreas),
    travelBufferMinutes,
  }
}

function currentIndiaTime() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '00'
  return Number(part('hour')) * 60 + Number(part('minute'))
}

function requireFuturePreference(date: string, time: string) {
  const today = indiaDateKey()
  if (!isValidDateKey(date) || date < today || !isValidTimeKey(time)) {
    throw new HttpsError('invalid-argument', 'Enter a valid future date and 24-hour time preference.')
  }
  if (date === today && minutesAfterMidnight(time) <= currentIndiaTime()) {
    throw new HttpsError('invalid-argument', 'Choose a preferred time later than the current local time.')
  }
}

function parsePrice(value: unknown) {
  const data = asData(value, 'Service price')
  if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount < 0
    || data.currency !== 'INR') {
    throw new HttpsError('failed-precondition', 'The selected service does not have a valid INR price.')
  }
  return { amount: data.amount, currency: 'INR' as const }
}

function parseDuration(value: unknown) {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 1440) {
    throw new HttpsError('failed-precondition', 'The selected service has an invalid configured duration.')
  }
  return value
}

function requiredBookingId(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{20}$/.test(value)) {
    throw new HttpsError('invalid-argument', 'A valid booking reference is required.')
  }
  return value
}

function bookingRequestFingerprint(input: {
  uid: string
  email: string
  serviceId: string
  customerName: string
  customerPhone: string
  appointmentDate: string
  preferredTime: string
  homeVisitAddress: HomeVisitAddress
  specialInstructions: string
  referenceImagePath: string | null
}) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}

function validStatus(value: unknown): value is BookingStatus {
  return value === 'pending' || value === 'confirmed' || value === 'in_progress'
    || value === 'completed' || value === 'cancelled' || value === 'rejected'
}

function parseReservation(value: unknown, bookingId: string): BookingReservation {
  const data = asData(value, 'Availability reservation')
  if (data.bookingId !== bookingId
    || typeof data.startMinute !== 'number'
    || typeof data.endMinute !== 'number'
    || typeof data.exclusiveDay !== 'boolean') {
    throw new HttpsError('failed-precondition', 'An existing availability reservation is invalid.')
  }
  return {
    bookingId,
    startMinute: data.startMinute,
    endMinute: data.endMinute,
    exclusiveDay: data.exclusiveDay,
  }
}

function parseStatusHistory(value: unknown) {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value)) {
    throw new HttpsError('failed-precondition', 'Booking status history is invalid.')
  }
  return value
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The requested booking operation could not be completed.'
}

export const createBookingRequest = onCall({ region: 'asia-south1' }, async (request) => {
  const customer = requireCustomer(request)
  const data = asData(request.data, 'Booking request')
  requireKeys(
    data,
    ['bookingId', 'requestToken', 'serviceId', 'customerName', 'customerPhone',
      'appointmentDate', 'preferredTime', 'homeVisitAddress', 'specialInstructions', 'referenceImagePath'],
    ['bookingId', 'requestToken', 'serviceId', 'customerName', 'customerPhone',
      'appointmentDate', 'preferredTime', 'homeVisitAddress', 'specialInstructions', 'referenceImagePath'],
    'Booking request',
  )

  const bookingId = requiredBookingId(data.bookingId)
  const requestToken = stringField(data, 'requestToken', 80, 16)
  const serviceId = stringField(data, 'serviceId', 128)
  const customerName = stringField(data, 'customerName', 100, 2)
  const customerPhone = stringField(data, 'customerPhone', 30, 7)
  const phoneDigits = customerPhone.replace(/\D/g, '')
  if (phoneDigits.length < 7 || phoneDigits.length > 15 || !/^[0-9+() .-]+$/.test(customerPhone)) {
    throw new HttpsError('invalid-argument', 'Enter a valid phone number containing 7 to 15 digits.')
  }
  const appointmentDate = stringField(data, 'appointmentDate', 10, 10)
  const preferredTime = stringField(data, 'preferredTime', 5, 5)
  requireFuturePreference(appointmentDate, preferredTime)
  const address = parseAddress(data.homeVisitAddress)
  const specialInstructions = stringField(data, 'specialInstructions', 500, 0)
  const referenceImagePath = data.referenceImagePath
  if (referenceImagePath !== null
    && referenceImagePath !== `booking-references/${customer.uid}/${bookingId}/reference`) {
    throw new HttpsError('invalid-argument', 'The reference image path does not belong to this booking.')
  }

  const bookingRef = db.collection('bookings').doc(bookingId)
  const idempotencyRef = db.collection('bookingIdempotency').doc(bookingId)
  const serviceRef = db.collection('services').doc(serviceId)
  const settingsRef = db.collection('settings').doc('public')
  const requestFingerprint = bookingRequestFingerprint({
    uid: customer.uid,
    email: customer.email,
    serviceId,
    customerName,
    customerPhone,
    appointmentDate,
    preferredTime,
    homeVisitAddress: address,
    specialInstructions,
    referenceImagePath,
  })

  try {
    return await db.runTransaction(async (transaction) => {
      const existingBooking = await transaction.get(bookingRef)
      if (existingBooking.exists) {
        const existing = existingBooking.data()
        if (!existing) {
          throw new HttpsError('internal', 'The existing booking could not be read.')
        }
        const idempotencySnapshot = await transaction.get(idempotencyRef)
        const idempotency = idempotencySnapshot.data()
        if (existing.customerId === customer.uid
          && idempotency?.customerId === customer.uid
          && idempotency.requestToken === requestToken
          && idempotency.requestFingerprint === requestFingerprint) {
          return {
            bookingId,
            priceSnapshot: existing.servicePriceSnapshot,
            areaReviewRequired: existing.areaReviewRequired === true,
            scheduleReviewRequired: existing.scheduleReviewRequired === true,
            idempotent: true,
          }
        }
        if (existing.customerId === customer.uid && idempotency?.requestToken === requestToken) {
          throw new HttpsError('failed-precondition', 'This booking reference belongs to a different request. Submit again to create a new request.')
        }
        throw new HttpsError('already-exists', 'This booking reference is already in use.')
      }

      const [serviceSnapshot, settingsSnapshot] = await Promise.all([
        transaction.get(serviceRef),
        transaction.get(settingsRef),
      ])
      const service = serviceSnapshot.data()
      if (!serviceSnapshot.exists || !service || service.isPublished !== true) {
        throw new HttpsError('failed-precondition', 'This service is not currently published for booking.')
      }
      if (typeof service.name !== 'string' || !service.name.trim()) {
        throw new HttpsError('failed-precondition', 'The selected service has invalid name data.')
      }
      const priceSnapshot = parsePrice(service.price)
      const durationMinutesSnapshot = parseDuration(service.durationMinutes)
      const settingsData = settingsSnapshot.data()
      if (!settingsSnapshot.exists || !settingsData
        || settingsData.isPublished !== true
        || typeof settingsData.isBookingOpen !== 'boolean') {
        throw new HttpsError(
          'failed-precondition',
          'Published business settings are required before booking requests can be submitted.',
        )
      }
      const settings = parseSettings(settingsData)
      if (!settings.isBookingOpen) {
        throw new HttpsError('failed-precondition', 'New booking requests are currently closed.')
      }

      const areaReviewRequired = !addressMatchesServiceArea(address, settings.serviceAreas)
      const scheduleReviewRequired = !isWithinConfiguredHours(
        appointmentDate,
        preferredTime,
        settings.businessHours,
        settings.unavailableDates,
        durationMinutesSnapshot,
        settings.unavailableTimes.includes(`${appointmentDate}T${preferredTime}`) ? [preferredTime] : [],
      )
      if (scheduleReviewRequired) {
        throw new HttpsError('failed-precondition', 'Choose a working day and time that fits the full service duration and configured business hours.')
      }
      const now = Timestamp.now()

      transaction.create(bookingRef, {
        customerId: customer.uid,
        customerName,
        customerEmail: customer.email,
        customerPhone,
        serviceId,
        serviceName: service.name.trim(),
        servicePriceSnapshot: priceSnapshot,
        durationMinutesSnapshot,
        appointmentDate,
        preferredTime,
        homeVisitAddress: address,
        specialInstructions,
        referenceImagePath,
        status: 'pending',
        statusHistory: [{
          status: 'pending',
          changedAt: now,
          changedBy: customer.uid,
          actorRole: 'customer',
          reason: null,
        }],
        areaReviewRequired,
        scheduleReviewRequired,
        paymentStatus: 'unpaid',
        paymentAmount: null,
        paymentMethod: null,
        paymentReference: null,
        paymentRecordId: null,
        paymentRecordedAt: null,
        paymentRecordedBy: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
      transaction.create(idempotencyRef, {
        customerId: customer.uid,
        requestToken,
        requestFingerprint,
        createdAt: FieldValue.serverTimestamp(),
      })

      return {
        bookingId,
        priceSnapshot,
        areaReviewRequired,
        scheduleReviewRequired,
        idempotent: false,
      }
    })
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error
    }
    throw new HttpsError('internal', getErrorMessage(error))
  }
})

export const updateBookingStatus = onCall({ region: 'asia-south1' }, async (request) => {
  const adminUid = requireAdmin(request)
  const data = asData(request.data, 'Booking update')
  const action = data.action
  if (action !== 'confirm' && action !== 'reject' && action !== 'cancel'
    && action !== 'in_progress' && action !== 'complete') {
    throw new HttpsError('invalid-argument', 'Choose a supported booking action.')
  }
  const bookingId = requiredBookingId(data.bookingId)
  const allowedKeys = ['bookingId', 'action', 'reason', 'confirmedDate', 'confirmedTime',
    'manualAreaReviewed', 'manualScheduleReviewed']
  requireKeys(data, ['bookingId', 'action'], allowedKeys, 'Booking update')

  const reason = data.reason === undefined ? '' : stringField(data, 'reason', 300, 0)
  if ((action === 'reject' || action === 'cancel') && reason.length < 5) {
    throw new HttpsError('invalid-argument', 'Provide a reason of at least five characters.')
  }

  const confirmedDate = action === 'confirm'
    ? stringField(data, 'confirmedDate', 10, 10)
    : null
  const confirmedTime = action === 'confirm'
    ? stringField(data, 'confirmedTime', 5, 5)
    : null
  if (action === 'confirm' && confirmedDate && confirmedTime) {
    requireFuturePreference(confirmedDate, confirmedTime)
  }
  const manualAreaReviewed = data.manualAreaReviewed === true
  const manualScheduleReviewed = data.manualScheduleReviewed === true

  const bookingRef = db.collection('bookings').doc(bookingId)
  const settingsRef = db.collection('settings').doc('public')
  try {
    await db.runTransaction(async (transaction) => {
      const bookingSnapshot = await transaction.get(bookingRef)
      if (!bookingSnapshot.exists) {
        throw new HttpsError('not-found', 'This booking request no longer exists.')
      }
      const booking = bookingSnapshot.data()
      if (!booking) {
        throw new HttpsError('failed-precondition', 'This booking could not be read.')
      }
      if (!validStatus(booking.status)) {
        throw new HttpsError('failed-precondition', 'This booking has an unsupported status.')
      }
      if (action === 'confirm' && booking.cancellationRequest?.status === 'requested') {
        throw new HttpsError('failed-precondition', 'Resolve the customer cancellation request before confirming.')
      }
      let nextStatus: BookingStatus
      try {
        nextStatus = assertBookingTransition(booking.status, action as BookingAction)
      } catch (error) {
        throw new HttpsError('failed-precondition', getErrorMessage(error))
      }

      let settings: BusinessSettings | null = null
      let reservationRef: DocumentReference | null = null
      let reservationSnapshot: DocumentSnapshot | null = null
      let legacyBookingsSnapshot: QuerySnapshot | null = null
      let legacyConfirmedBookingsSnapshot: QuerySnapshot | null = null
      let legacySlotsSnapshot: QuerySnapshot | null = null
      if (action === 'confirm') {
        const settingsSnapshot = await transaction.get(settingsRef)
        settings = parseSettings(settingsSnapshot.exists ? settingsSnapshot.data() : undefined)
        const address = parseAddress(booking.homeVisitAddress)
        const areaNeedsReview = !addressMatchesServiceArea(address, settings.serviceAreas)
        const scheduleNeedsReview = !isWithinConfiguredHours(
          confirmedDate as string,
          confirmedTime as string,
          settings.businessHours,
          settings.unavailableDates,
          booking.durationMinutesSnapshot == null ? null : parseDuration(booking.durationMinutesSnapshot),
          settings.unavailableTimes.includes(`${confirmedDate}T${confirmedTime}`) ? [confirmedTime as string] : [],
        )
        if (areaNeedsReview && !manualAreaReviewed) {
          throw new HttpsError('failed-precondition', 'Review the home-visit area manually before confirming this request.')
        }
        if (scheduleNeedsReview && !manualScheduleReviewed) {
          throw new HttpsError('failed-precondition', 'Review the requested date and time manually before confirming.')
        }

        reservationRef = db.collection('availabilityLocks').doc(confirmedDate as string)
        const legacyBookingsQuery = db.collection('bookings')
          .where('appointmentDate', '==', confirmedDate)
        const legacyConfirmedBookingsQuery = db.collection('bookings')
          .where('confirmedDate', '==', confirmedDate)
        const legacySlotsQuery = db.collection('bookingSlots')
          .where('appointmentDate', '==', confirmedDate)
        ;[reservationSnapshot, legacyBookingsSnapshot, legacyConfirmedBookingsSnapshot, legacySlotsSnapshot] = await Promise.all([
          transaction.get(reservationRef),
          transaction.get(legacyBookingsQuery),
          transaction.get(legacyConfirmedBookingsQuery),
          transaction.get(legacySlotsQuery),
        ])
      } else if (action === 'cancel') {
        const date = typeof booking.confirmedDate === 'string'
          ? booking.confirmedDate
          : typeof booking.appointmentDate === 'string' ? booking.appointmentDate : null
        if (date && isValidDateKey(date)) {
          reservationRef = db.collection('availabilityLocks').doc(date)
          reservationSnapshot = await transaction.get(reservationRef)
        }
      }

      let confirmedEndTime: string | null = null
      let reservationEntries: Record<string, BookingReservation> = {}
      if (action === 'confirm' && reservationRef && confirmedDate && confirmedTime) {
        const reservationData = reservationSnapshot?.data()
        const rawReservations = reservationData?.reservations ?? {}
        if (typeof rawReservations !== 'object' || rawReservations === null || Array.isArray(rawReservations)) {
          throw new HttpsError('failed-precondition', 'The saved availability lock is invalid.')
        }
        reservationEntries = Object.fromEntries(
          Object.entries(rawReservations).map(([id, value]) => [id, parseReservation(value, id)]),
        )
        const legacyBookings = [
          ...(legacyBookingsSnapshot?.docs ?? []),
          ...(legacyConfirmedBookingsSnapshot?.docs ?? []),
        ]
        const legacyConfirmed = legacyBookings.some((legacy) => {
          if (legacy.id === bookingId) return false
          const fields = legacy.data()
          const date = typeof fields.confirmedDate === 'string'
            ? fields.confirmedDate
            : typeof fields.appointmentDate === 'string' ? fields.appointmentDate : null
          return date === confirmedDate
            && (fields.status === 'confirmed' || fields.status === 'in_progress')
            && !reservationEntries[legacy.id]
        }) ?? false
        if (legacyConfirmed || (legacySlotsSnapshot?.docs.some((slot) => slot.data().bookingId !== bookingId) ?? false)) {
          throw new HttpsError('already-exists', 'A legacy booking with an unspecified duration already occupies this date. Review that booking before confirming another.')
        }

        const duration = booking.durationMinutesSnapshot == null
          ? null
          : parseDuration(booking.durationMinutesSnapshot)
        let candidate: BookingReservation
        try {
          candidate = makeReservation(bookingId, confirmedTime, duration)
        } catch (error) {
          throw new HttpsError('failed-precondition', getErrorMessage(error))
        }
        if (Object.values(reservationEntries).some((existing) => reservationsConflict(candidate, existing, 0, 0, settings?.travelBufferMinutes ?? 180))) {
          throw new HttpsError('already-exists', 'This time overlaps an already confirmed home visit.')
        }
        reservationEntries[bookingId] = candidate
        if (duration !== null) {
          const endMinute = candidate.endMinute
          confirmedEndTime = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}`
        }
      }

      const history = parseStatusHistory(booking.statusHistory)
      if (history.length >= 100) {
        throw new HttpsError('failed-precondition', 'This booking has reached the status-history limit.')
      }
      const update: Data = {
        status: nextStatus,
        updatedAt: FieldValue.serverTimestamp(),
        statusHistory: [...history, {
          status: nextStatus,
          changedAt: Timestamp.now(),
          changedBy: adminUid,
          actorRole: 'admin',
          reason: reason || null,
        }],
      }

      if (action === 'confirm' && reservationRef && confirmedDate && confirmedTime) {
        update.confirmedDate = confirmedDate
        update.confirmedTime = confirmedTime
        update.confirmedEndTime = confirmedEndTime
        const address = parseAddress(booking.homeVisitAddress)
        update.areaReviewRequired = false
        update.scheduleReviewRequired = false
        if (!addressMatchesServiceArea(address, settings?.serviceAreas ?? [])) {
          update.areaReviewReviewedBy = adminUid
          update.areaReviewReviewedAt = Timestamp.now()
        }
        if (!isWithinConfiguredHours(
          confirmedDate,
          confirmedTime,
          settings?.businessHours ?? {},
          settings?.unavailableDates ?? [],
          booking.durationMinutesSnapshot == null ? null : parseDuration(booking.durationMinutesSnapshot),
          settings?.unavailableTimes.includes(`${confirmedDate}T${confirmedTime}`) ? [confirmedTime] : [],
        )) {
          update.scheduleReviewReviewedBy = adminUid
          update.scheduleReviewReviewedAt = Timestamp.now()
        }
        transaction.set(reservationRef, {
          date: confirmedDate,
          reservations: reservationEntries,
          updatedAt: FieldValue.serverTimestamp(),
        })
      }

      if (action === 'reject') {
        update.rejectionReason = reason
      }
      if (action === 'cancel') {
        update.cancellationReason = reason
        if (reservationRef?.id && reservationSnapshot?.exists) {
          const reservationData = reservationSnapshot.data()
          const rawReservations = reservationData?.reservations ?? {}
          if (typeof rawReservations !== 'object' || rawReservations === null || Array.isArray(rawReservations)) {
            throw new HttpsError('failed-precondition', 'The saved availability lock is invalid.')
          }
          const remaining = { ...rawReservations }
          delete remaining[bookingId]
          if (Object.keys(remaining).length === 0) {
            transaction.delete(reservationRef)
          } else {
            transaction.update(reservationRef, {
              reservations: remaining,
              updatedAt: FieldValue.serverTimestamp(),
            })
          }
        }
      }

      transaction.update(bookingRef, update)
    })
    return { bookingId, status: action === 'in_progress' ? 'in_progress' : action === 'complete' ? 'completed' : action === 'confirm' ? 'confirmed' : action === 'reject' ? 'rejected' : 'cancelled' }
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error
    }
    throw new HttpsError('internal', getErrorMessage(error))
  }
})
