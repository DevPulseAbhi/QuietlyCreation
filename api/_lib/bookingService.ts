import { createHash } from 'node:crypto'
import type { DecodedIdToken } from 'firebase-admin/auth'
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase-admin/firestore'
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
} from '../../functions/src/bookingLogic.js'
import { ApiError } from './apiError.js'

type Data = DocumentData

type BusinessSettings = {
  isBookingOpen: boolean
  businessHours: Record<string, string>
  unavailableDates: string[]
  unavailableTimes: string[]
  serviceAreas: HomeVisitServiceArea[]
  travelBufferMinutes: number
}

function objectValue(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError(400, 'invalid-argument', `${label} must be an object.`)
  }
  return value as Record<string, unknown>
}

function requireKeys(data: Record<string, unknown>, required: string[], allowed: string[], label: string) {
  const keys = Object.keys(data)
  if (required.some((key) => !(key in data)) || keys.some((key) => !allowed.includes(key))) {
    throw new ApiError(400, 'invalid-argument', `${label} contains missing or unsupported fields.`)
  }
}

function stringField(data: Record<string, unknown>, key: string, maximumLength: number, minimumLength = 1) {
  const value = data[key]
  if (typeof value !== 'string' || value.trim().length < minimumLength || value.length > maximumLength) {
    throw new ApiError(400, 'invalid-argument', `${key} must contain ${minimumLength} to ${maximumLength} characters.`)
  }
  return value.trim()
}

function requireCustomer(user: DecodedIdToken) {
  if (typeof user.email !== 'string' || !user.email.includes('@')) {
    throw new ApiError(412, 'failed-precondition', 'A valid email address is required on your signed-in account.')
  }
  return { uid: user.uid, email: user.email }
}

function parseAddress(value: unknown): HomeVisitAddress {
  const data = objectValue(value, 'Home-visit address')
  requireKeys(
    data,
    ['addressLine', 'locality', 'city', 'pincode', 'landmark'],
    ['addressLine', 'locality', 'city', 'pincode', 'landmark'],
    'Home-visit address',
  )
  const address = {
    addressLine: stringField(data, 'addressLine', 200, 5),
    locality: stringField(data, 'locality', 100, 2),
    city: stringField(data, 'city', 100, 2),
    pincode: stringField(data, 'pincode', 6, 6),
    landmark: data.landmark === null ? null : stringField(data, 'landmark', 100),
  }
  if (!/^\d{6}$/.test(address.pincode)) {
    throw new ApiError(400, 'invalid-argument', 'Pincode must contain exactly six digits.')
  }
  return address
}

function parseServiceAreas(value: unknown): HomeVisitServiceArea[] {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value) || value.length > 200) {
    throw new ApiError(412, 'failed-precondition', 'Configured service areas are invalid.')
  }
  return value.map((item) => {
    const data = objectValue(item, 'Service area')
    if (Object.keys(data).some((key) => !['locality', 'city', 'pincodes'].includes(key))) {
      throw new ApiError(412, 'failed-precondition', 'A configured service area contains unsupported fields.')
    }
    const locality = stringField(data, 'locality', 100, 2)
    const city = stringField(data, 'city', 100, 2)
    if (!Array.isArray(data.pincodes) || data.pincodes.length === 0
      || data.pincodes.length > 100
      || data.pincodes.some((pincode) => typeof pincode !== 'string' || !/^\d{6}$/.test(pincode))) {
      throw new ApiError(412, 'failed-precondition', 'A configured service area has invalid pincodes.')
    }
    return { locality, city, pincodes: data.pincodes as string[] }
  })
}

function parseSettings(value: Data | undefined): BusinessSettings {
  if (!value) {
    return { isBookingOpen: true, businessHours: {}, unavailableDates: [], unavailableTimes: [], serviceAreas: [], travelBufferMinutes: 180 }
  }
  const rawHours = value.businessHours ?? {}
  if (typeof rawHours !== 'object' || rawHours === null || Array.isArray(rawHours)) {
    throw new ApiError(412, 'failed-precondition', 'Configured business hours are invalid.')
  }
  const businessHours: Record<string, string> = {}
  for (const [day, hours] of Object.entries(rawHours)) {
    if (!['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].includes(day)
      || typeof hours !== 'string') {
      throw new ApiError(412, 'failed-precondition', 'Configured business hours contain invalid values.')
    }
    businessHours[day] = hours
  }
  const unavailableDates = value.unavailableDates ?? []
  if (!Array.isArray(unavailableDates)
    || unavailableDates.some((date) => typeof date !== 'string' || !isValidDateKey(date))) {
    throw new ApiError(412, 'failed-precondition', 'Configured unavailable dates are invalid.')
  }
  const unavailableTimes = value.unavailableTimes ?? []
  if (!Array.isArray(unavailableTimes) || unavailableTimes.some((time) => typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time)
    || !isValidDateKey(time.slice(0, 10)) || !isValidTimeKey(time.slice(11)))) {
    throw new ApiError(412, 'failed-precondition', 'Configured unavailable times are invalid.')
  }
  const storedBuffer = value.travelBufferMinutes ?? 180
  if (!Number.isInteger(storedBuffer) || storedBuffer < 0 || storedBuffer > 1440) {
    throw new ApiError(412, 'failed-precondition', 'Configured appointment buffer is invalid.')
  }
  const travelBufferMinutes = Math.max(180, storedBuffer)
  if (value.isBookingOpen !== undefined && typeof value.isBookingOpen !== 'boolean') {
    throw new ApiError(412, 'failed-precondition', 'The booking request setting is invalid.')
  }
  return {
    isBookingOpen: value.isBookingOpen !== false,
    businessHours,
    unavailableDates: unavailableDates as string[],
    unavailableTimes: unavailableTimes as string[],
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
    throw new ApiError(400, 'invalid-argument', 'Enter a valid future date and 24-hour time preference.')
  }
  if (date === today && minutesAfterMidnight(time) <= currentIndiaTime()) {
    throw new ApiError(400, 'invalid-argument', 'Choose a preferred time later than the current local time.')
  }
}

function parsePrice(value: unknown) {
  const data = objectValue(value, 'Service price')
  if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount < 0
    || data.currency !== 'INR') {
    throw new ApiError(412, 'failed-precondition', 'The selected service does not have a valid INR price.')
  }
  return { amount: data.amount, currency: 'INR' as const }
}

function parseDuration(value: unknown) {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 1440) {
    throw new ApiError(412, 'failed-precondition', 'The selected service has an invalid configured duration.')
  }
  return value
}

function requiredBookingId(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{20}$/.test(value)) {
    throw new ApiError(400, 'invalid-argument', 'A valid booking reference is required.')
  }
  return value
}

function bookingRequestFingerprint(input: {
  uid: string
  email: string
  serviceIds: string[]
  customerName: string
  customerPhone: string
  appointmentDate: string
  preferredTime: string
  homeVisitAddress: HomeVisitAddress
  specialInstructions: string
  referenceImagePath: string | null
  paymentMethod: 'pay_after_service'
}) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}

function validStatus(value: unknown): value is BookingStatus {
  return value === 'pending' || value === 'confirmed' || value === 'in_progress'
    || value === 'completed' || value === 'cancelled' || value === 'rejected'
}

function parseReservation(value: unknown, bookingId: string): BookingReservation {
  const data = objectValue(value, 'Availability reservation')
  if (data.bookingId !== bookingId
    || typeof data.startMinute !== 'number'
    || typeof data.endMinute !== 'number'
    || typeof data.exclusiveDay !== 'boolean') {
    throw new ApiError(412, 'failed-precondition', 'An existing availability reservation is invalid.')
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
    throw new ApiError(412, 'failed-precondition', 'Booking status history is invalid.')
  }
  return value
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The requested booking operation could not be completed.'
}

function dateOffset(date: string, relativeTo: string) {
  return Math.round(
    (Date.parse(`${date}T00:00:00.000Z`) - Date.parse(`${relativeTo}T00:00:00.000Z`)) / 86_400_000,
  )
}

function dateWithOffset(date: string, offset: number) {
  const shifted = new Date(`${date}T00:00:00.000Z`)
  shifted.setUTCDate(shifted.getUTCDate() + offset)
  return shifted.toISOString().slice(0, 10)
}

export async function createBookingRequest(db: Firestore, user: DecodedIdToken, value: unknown) {
  const customer = requireCustomer(user)
  const data = objectValue(value, 'Booking request')
  requireKeys(
    data,
    ['bookingId', 'requestToken', 'customerName', 'customerPhone',
      'appointmentDate', 'preferredTime', 'homeVisitAddress', 'specialInstructions', 'referenceImagePath', 'paymentMethod'],
    ['bookingId', 'requestToken', 'serviceId', 'serviceIds', 'customerName', 'customerPhone',
      'appointmentDate', 'preferredTime', 'homeVisitAddress', 'specialInstructions', 'referenceImagePath', 'paymentMethod'],
    'Booking request',
  )

  const bookingId = requiredBookingId(data.bookingId)
  const requestToken = stringField(data, 'requestToken', 80, 16)
  const serviceIds = data.serviceIds === undefined
    ? [stringField(data, 'serviceId', 128)]
    : Array.isArray(data.serviceIds) && data.serviceIds.length > 0 && data.serviceIds.length <= 100
      ? data.serviceIds.map((id) => {
        if (typeof id !== 'string' || !id.trim() || id.length > 128) {
          throw new ApiError(400, 'invalid-argument', 'Choose valid services from the current menu.')
        }
        return id
      })
      : (() => { throw new ApiError(400, 'invalid-argument', 'Choose at least one valid service.') })()
  if (new Set(serviceIds).size !== serviceIds.length) {
    throw new ApiError(400, 'invalid-argument', 'Each service can only be selected once.')
  }
  const serviceId = serviceIds[0]
  const customerName = stringField(data, 'customerName', 100, 2)
  const customerPhone = stringField(data, 'customerPhone', 30, 7)
  const phoneDigits = customerPhone.replace(/\D/g, '')
  if (phoneDigits.length < 7 || phoneDigits.length > 15 || !/^[0-9+() .-]+$/.test(customerPhone)) {
    throw new ApiError(400, 'invalid-argument', 'Enter a valid phone number containing 7 to 15 digits.')
  }
  const appointmentDate = stringField(data, 'appointmentDate', 10, 10)
  const preferredTime = stringField(data, 'preferredTime', 5, 5)
  if (data.paymentMethod !== 'pay_after_service') {
    throw new ApiError(400, 'invalid-argument', 'Choose a supported payment method.')
  }
  const paymentMethod = data.paymentMethod
  requireFuturePreference(appointmentDate, preferredTime)
  const address = parseAddress(data.homeVisitAddress)
  const specialInstructions = stringField(data, 'specialInstructions', 500, 0)
  const referenceImagePath = data.referenceImagePath
  if (referenceImagePath !== null
    && referenceImagePath !== `booking-references/${customer.uid}/${bookingId}/reference`) {
    throw new ApiError(400, 'invalid-argument', 'The reference image path does not belong to this booking.')
  }

  const bookingRef = db.collection('bookings').doc(bookingId)
  const idempotencyRef = db.collection('bookingIdempotency').doc(bookingId)
  const serviceRefs = serviceIds.map((id) => db.collection('services').doc(id))
  const settingsRef = db.collection('settings').doc('public')
  const fingerprint = bookingRequestFingerprint({
    uid: customer.uid,
    email: customer.email,
    serviceIds,
    customerName,
    customerPhone,
    appointmentDate,
    preferredTime,
    homeVisitAddress: address,
    specialInstructions,
    referenceImagePath: referenceImagePath as string | null,
    paymentMethod,
  })

  return db.runTransaction(async (transaction) => {
    const existingBooking = await transaction.get(bookingRef)
    if (existingBooking.exists) {
      const existing = existingBooking.data()
      if (!existing) {
        throw new ApiError(500, 'internal', 'The existing booking could not be read.')
      }
      const idempotencySnapshot = await transaction.get(idempotencyRef)
      const idempotency = idempotencySnapshot.data()
      if (existing.customerId === customer.uid
        && idempotency?.customerId === customer.uid
        && idempotency.requestToken === requestToken
        && idempotency.requestFingerprint === fingerprint) {
        return {
          bookingId,
          priceSnapshot: existing.servicePriceSnapshot,
          areaReviewRequired: existing.areaReviewRequired === true,
          scheduleReviewRequired: existing.scheduleReviewRequired === true,
          idempotent: true,
        }
      }
      if (existing.customerId === customer.uid && idempotency?.requestToken === requestToken) {
        throw new ApiError(409, 'failed-precondition', 'This booking reference belongs to a different request. Submit again to create a new request.')
      }
      throw new ApiError(409, 'already-exists', 'This booking reference is already in use.')
    }

    const [serviceSnapshots, settingsSnapshot] = await Promise.all([
      Promise.all(serviceRefs.map((ref) => transaction.get(ref))),
      transaction.get(settingsRef),
    ])
    const serviceRecords = serviceSnapshots.map((snapshot, index) => {
      const service = snapshot.data()
      if (!snapshot.exists || !service || service.isPublished !== true) {
        throw new ApiError(409, 'failed-precondition', 'A selected service is not currently published for booking.')
      }
      if (typeof service.name !== 'string' || !service.name.trim()) {
        throw new ApiError(409, 'failed-precondition', 'A selected service has invalid name data.')
      }
      return {
        serviceId: serviceIds[index],
        serviceName: service.name.trim(),
        price: parsePrice(service.price),
        durationMinutes: parseDuration(service.durationMinutes),
      }
    })
    const currency = serviceRecords[0].price.currency
    if (serviceRecords.some((service) => service.price.currency !== currency)) {
      throw new ApiError(409, 'failed-precondition', 'Selected services must use the same currency.')
    }
    const priceSnapshot = {
      amount: serviceRecords.reduce((total, service) => total + service.price.amount, 0),
      currency,
    }
    const durationMinutesSnapshot = serviceRecords.every((service) => service.durationMinutes !== null)
      ? serviceRecords.reduce((total, service) => total + (service.durationMinutes ?? 0), 0)
      : null
    if (durationMinutesSnapshot !== null && durationMinutesSnapshot > 1440) {
      throw new ApiError(409, 'failed-precondition', 'The combined service duration is too long to book.')
    }
    const settingsData = settingsSnapshot.data()
    if (!settingsSnapshot.exists || !settingsData
      || settingsData.isPublished !== true
      || typeof settingsData.isBookingOpen !== 'boolean') {
      throw new ApiError(409, 'failed-precondition', 'Published business settings are required before booking requests can be submitted.')
    }
    const settings = parseSettings(settingsData)
    if (!settings.isBookingOpen) {
      throw new ApiError(409, 'failed-precondition', 'New booking requests are currently closed.')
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
      throw new ApiError(412, 'failed-precondition', 'The selected appointment time is outside the configured working days or hours, blocked, or too short for the combined service duration.')
    }
    const now = Timestamp.now()

    transaction.create(bookingRef, {
      customerId: customer.uid,
      customerName,
      customerEmail: customer.email,
      customerPhone,
      serviceId,
      serviceName: serviceRecords.map((service) => service.serviceName).join(' + '),
      serviceIds,
      servicesSnapshot: serviceRecords.map((service) => ({
        serviceId: service.serviceId,
        serviceName: service.serviceName,
        servicePriceSnapshot: service.price,
        durationMinutesSnapshot: service.durationMinutes,
      })),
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
      paymentMethod,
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
      requestFingerprint: fingerprint,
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
}

export async function updateBookingStatus(db: Firestore, user: DecodedIdToken, value: unknown) {
  const data = objectValue(value, 'Booking update')
  const action = data.action
  if (action !== 'confirm' && action !== 'reject' && action !== 'cancel'
    && action !== 'in_progress' && action !== 'complete') {
    throw new ApiError(400, 'invalid-argument', 'Choose a supported booking action.')
  }
  const bookingId = requiredBookingId(data.bookingId)
  requireKeys(
    data,
    ['bookingId', 'action'],
    ['bookingId', 'action', 'reason', 'confirmedDate', 'confirmedTime',
      'manualAreaReviewed', 'manualScheduleReviewed'],
    'Booking update',
  )
  const reason = data.reason === undefined ? '' : stringField(data, 'reason', 300, 0)
  if ((action === 'reject' || action === 'cancel') && reason.length < 5) {
    throw new ApiError(400, 'invalid-argument', 'Provide a reason of at least five characters.')
  }

  const confirmedDate = action === 'confirm' ? stringField(data, 'confirmedDate', 10, 10) : null
  const confirmedTime = action === 'confirm' ? stringField(data, 'confirmedTime', 5, 5) : null
  if (action === 'confirm' && confirmedDate && confirmedTime) {
    requireFuturePreference(confirmedDate, confirmedTime)
  }
  const manualAreaReviewed = data.manualAreaReviewed === true
  const manualScheduleReviewed = data.manualScheduleReviewed === true
  const bookingRef = db.collection('bookings').doc(bookingId)
  const settingsRef = db.collection('settings').doc('public')

  return db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef)
    if (!bookingSnapshot.exists) {
      throw new ApiError(404, 'not-found', 'This booking request no longer exists.')
    }
    const booking = bookingSnapshot.data()
    if (!booking) {
      throw new ApiError(409, 'failed-precondition', 'This booking could not be read.')
    }
    if (!validStatus(booking.status)) {
      throw new ApiError(409, 'failed-precondition', 'This booking has an unsupported status.')
    }
    if (action === 'confirm' && booking.cancellationRequest?.status === 'requested') {
      throw new ApiError(409, 'failed-precondition', 'Resolve the customer cancellation request before confirming.')
    }

    let nextStatus: BookingStatus
    try {
      nextStatus = assertBookingTransition(booking.status, action as BookingAction)
    } catch (error) {
      throw new ApiError(409, 'failed-precondition', errorMessage(error))
    }

    let settings: BusinessSettings | null = null
    let lockDate = ''
    let lockRef: DocumentReference | null = null
    let lockSnapshot: DocumentSnapshot | null = null
    let lockSnapshots: Array<{ date: string; snapshot: DocumentSnapshot }> = []
    let legacyBookingSnapshots: QuerySnapshot[] = []
    let legacySlotSnapshots: QuerySnapshot[] = []
    let candidate: BookingReservation | null = null
    let reservations: Record<string, BookingReservation> = {}
    let confirmedEndTime: string | null = null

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
        throw new ApiError(409, 'failed-precondition', 'Review the home-visit area manually before confirming this request.')
      }
      if (scheduleNeedsReview && !manualScheduleReviewed) {
        throw new ApiError(409, 'failed-precondition', 'Review the requested date and time manually before confirming.')
      }

      lockDate = confirmedDate as string
      const dates = [-1, 0, 1].map((offset) => dateWithOffset(lockDate, offset))
      lockSnapshots = await Promise.all(dates.map(async (date) => ({
        date,
        snapshot: await transaction.get(db.collection('availabilityLocks').doc(date)),
      })))
      const queryGroups = await Promise.all(dates.map(async (date) => {
        const [byPreference, byConfirmation, slots] = await Promise.all([
          transaction.get(db.collection('bookings').where('appointmentDate', '==', date)),
          transaction.get(db.collection('bookings').where('confirmedDate', '==', date)),
          transaction.get(db.collection('bookingSlots').where('appointmentDate', '==', date)),
        ])
        return { byPreference, byConfirmation, slots }
      }))
      legacyBookingSnapshots = queryGroups.flatMap(({ byPreference, byConfirmation }) => [byPreference, byConfirmation])
      legacySlotSnapshots = queryGroups.map(({ slots }) => slots)

      const reservationsByDate = new Map<string, Record<string, BookingReservation>>()
      for (const { date, snapshot } of lockSnapshots) {
        const rawReservations = snapshot.data()?.reservations ?? {}
        if (typeof rawReservations !== 'object' || rawReservations === null || Array.isArray(rawReservations)) {
          throw new ApiError(409, 'failed-precondition', 'The saved availability lock is invalid.')
        }
        reservationsByDate.set(date, Object.fromEntries(
          Object.entries(rawReservations).map(([id, value]) => [id, parseReservation(value, id)]),
        ))
      }

      try {
        candidate = makeReservation(
          bookingId,
          confirmedTime as string,
          booking.durationMinutesSnapshot == null ? null : parseDuration(booking.durationMinutesSnapshot),
        )
      } catch (error) {
        throw new ApiError(409, 'failed-precondition', errorMessage(error))
      }

      for (const [date, entries] of reservationsByDate) {
        const offset = dateOffset(date, lockDate)
        if (Object.values(entries).some((existing) => reservationsConflict(candidate as BookingReservation, existing, 0, offset, settings?.travelBufferMinutes ?? 180))) {
          throw new ApiError(409, 'already-exists', 'This time conflicts with a confirmed home visit or its configured appointment buffer.')
        }
      }

      const legacyBookings = new Map<string, QueryDocumentSnapshot>()
      for (const snapshot of legacyBookingSnapshots) {
        for (const document of snapshot.docs) {
          legacyBookings.set(document.id, document)
        }
      }
      for (const legacy of legacyBookings.values()) {
        if (legacy.id === bookingId) {
          continue
        }
        const fields = legacy.data()
        if (fields.status !== 'confirmed' && fields.status !== 'in_progress') {
          continue
        }
        const date = typeof fields.confirmedDate === 'string'
          ? fields.confirmedDate
          : typeof fields.appointmentDate === 'string' ? fields.appointmentDate : null
        if (!date || !reservationsByDate.has(date) || reservationsByDate.get(date)?.[legacy.id]) {
          continue
        }
        const duration = fields.durationMinutesSnapshot == null ? null : parseDuration(fields.durationMinutesSnapshot)
        const startTime = typeof fields.confirmedTime === 'string'
          ? fields.confirmedTime
          : typeof fields.preferredTime === 'string' ? fields.preferredTime : null
        if (!startTime && duration !== null) {
          throw new ApiError(409, 'failed-precondition', 'A legacy confirmed booking has no valid time; review it before confirming another visit.')
        }
        const legacyReservation = makeReservation(legacy.id, startTime ?? '00:00', duration)
        if (reservationsConflict(candidate, legacyReservation, 0, dateOffset(date, lockDate), settings?.travelBufferMinutes ?? 180)) {
          throw new ApiError(409, 'already-exists', 'A legacy booking conflicts with this visit or its configured appointment buffer.')
        }
      }

      for (const snapshot of legacySlotSnapshots) {
        for (const slot of snapshot.docs) {
          const legacyBookingId = slot.data().bookingId
          if (typeof legacyBookingId === 'string' && legacyBookingId !== bookingId) {
            const date = typeof slot.data().appointmentDate === 'string' ? slot.data().appointmentDate : ''
            if (date && reservationsConflict(
              candidate,
              makeReservation(legacyBookingId, '00:00', null),
              0,
              dateOffset(date, lockDate),
              settings?.travelBufferMinutes ?? 180,
            )) {
              throw new ApiError(409, 'already-exists', 'A legacy booking slot conflicts with this visit.')
            }
          }
        }
      }

      reservations = reservationsByDate.get(lockDate) ?? {}
      reservations[bookingId] = candidate
      if (!candidate.exclusiveDay) {
        confirmedEndTime = `${String(Math.floor(candidate.endMinute / 60)).padStart(2, '0')}:${String(candidate.endMinute % 60).padStart(2, '0')}`
      }
    } else if (action === 'cancel') {
      const date = typeof booking.confirmedDate === 'string'
        ? booking.confirmedDate
        : typeof booking.appointmentDate === 'string' ? booking.appointmentDate : null
      if (date && isValidDateKey(date)) {
        lockDate = date
        lockRef = db.collection('availabilityLocks').doc(date)
        lockSnapshot = await transaction.get(lockRef)
      }
    }

    const history = parseStatusHistory(booking.statusHistory)
    if (history.length >= 100) {
      throw new ApiError(409, 'failed-precondition', 'This booking has reached the status-history limit.')
    }
    const update: Data = {
      status: nextStatus,
      updatedAt: FieldValue.serverTimestamp(),
      statusHistory: [...history, {
        status: nextStatus,
        changedAt: Timestamp.now(),
        changedBy: user.uid,
        actorRole: 'admin',
        reason: reason || null,
      }],
    }

    if (action === 'confirm' && candidate) {
      update.confirmedDate = confirmedDate
      update.confirmedTime = confirmedTime
      update.confirmedEndTime = confirmedEndTime
      const address = parseAddress(booking.homeVisitAddress)
      update.areaReviewRequired = false
      update.scheduleReviewRequired = false
      if (!addressMatchesServiceArea(address, settings?.serviceAreas ?? [])) {
        update.areaReviewReviewedBy = user.uid
        update.areaReviewReviewedAt = Timestamp.now()
      }
      if (!isWithinConfiguredHours(
        confirmedDate as string,
        confirmedTime as string,
        settings?.businessHours ?? {},
        settings?.unavailableDates ?? [],
        booking.durationMinutesSnapshot == null ? null : parseDuration(booking.durationMinutesSnapshot),
        settings?.unavailableTimes.includes(`${confirmedDate}T${confirmedTime}`) ? [confirmedTime as string] : [],
      )) {
        update.scheduleReviewReviewedBy = user.uid
        update.scheduleReviewReviewedAt = Timestamp.now()
      }
      transaction.set(db.collection('availabilityLocks').doc(lockDate), {
        date: lockDate,
        reservations,
        updatedAt: FieldValue.serverTimestamp(),
      })
    }

    if (action === 'reject') {
      update.rejectionReason = reason
    }
    if (action === 'cancel') {
      update.cancellationReason = reason
      if (lockRef && lockSnapshot?.exists) {
        const rawReservations = lockSnapshot.data()?.reservations ?? {}
        if (typeof rawReservations !== 'object' || rawReservations === null || Array.isArray(rawReservations)) {
          throw new ApiError(409, 'failed-precondition', 'The saved availability lock is invalid.')
        }
        const remaining = { ...rawReservations as Record<string, unknown> }
        delete remaining[bookingId]
        if (Object.keys(remaining).length === 0) {
          transaction.delete(lockRef)
        } else {
          transaction.update(lockRef, {
            reservations: remaining,
            updatedAt: FieldValue.serverTimestamp(),
          })
        }
      }
    }

    transaction.update(bookingRef, update)
    return {
      bookingId,
      status: action === 'in_progress' ? 'in_progress'
        : action === 'complete' ? 'completed'
          : action === 'confirm' ? 'confirmed'
            : action === 'reject' ? 'rejected' : 'cancelled',
    }
  })
}

function paymentPrice(value: unknown) {
  const price = objectValue(value, 'Booking price')
  if (typeof price.amount !== 'number' || !Number.isFinite(price.amount) || price.amount <= 0
    || price.currency !== 'INR') {
    throw new ApiError(409, 'failed-precondition', 'The booking does not have a valid INR price snapshot.')
  }
  return { amount: price.amount, currency: 'INR' as const }
}

export async function recordOfflinePayment(db: Firestore, user: DecodedIdToken, value: unknown) {
  const data = objectValue(value, 'Payment data')
  const bookingId = requiredBookingId(data.bookingId)
  const action = data.action
  if (action !== 'record_payment' && action !== 'record_refund') {
    throw new ApiError(400, 'invalid-argument', 'Choose a supported offline payment action.')
  }
  const bookingRef = db.collection('bookings').doc(bookingId)

  if (action === 'record_payment') {
    if (Object.keys(data).some((key) => !['bookingId', 'action', 'amount', 'method', 'reference'].includes(key))) {
      throw new ApiError(400, 'invalid-argument', 'Payment data contains unsupported fields.')
    }
    if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount <= 0) {
      throw new ApiError(400, 'invalid-argument', 'Enter a payment amount greater than zero.')
    }
    if (data.method !== 'UPI' && data.method !== 'Cash') {
      throw new ApiError(400, 'invalid-argument', 'Choose UPI or Cash as the payment method.')
    }
    const reference = data.reference === undefined
      ? null
      : typeof data.reference === 'string' && data.reference.trim().length <= 120
        ? data.reference.trim() || null
        : (() => { throw new ApiError(400, 'invalid-argument', 'Payment reference must be 120 characters or fewer.') })()
    const paymentRef = db.collection('payments').doc()

    await db.runTransaction(async (transaction) => {
      const bookingSnapshot = await transaction.get(bookingRef)
      if (!bookingSnapshot.exists) {
        throw new ApiError(404, 'not-found', 'This booking could not be found.')
      }
      const booking = bookingSnapshot.data()
      if (!booking) {
        throw new ApiError(409, 'failed-precondition', 'This booking could not be read.')
      }
      if (!['confirmed', 'in_progress', 'completed'].includes(booking.status)) {
        throw new ApiError(409, 'failed-precondition', 'Payment can only be recorded for an accepted home visit.')
      }
      if (booking.paymentStatus === 'paid' || booking.paymentStatus === 'refunded') {
        throw new ApiError(409, 'failed-precondition', 'This booking already has a payment record.')
      }
      const price = paymentPrice(booking.servicePriceSnapshot)
      if (data.amount !== price.amount) {
        throw new ApiError(409, 'failed-precondition', 'The recorded amount must match the booking’s authoritative service price.')
      }
      const now = Timestamp.now()
      transaction.create(paymentRef, {
        bookingId,
        customerId: booking.customerId,
        serviceId: booking.serviceId,
        amount: price.amount,
        currency: price.currency,
        method: data.method,
        reference,
        status: 'paid',
        paidAt: now,
        refundedAt: null,
        recordedBy: user.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
      transaction.update(bookingRef, {
        paymentStatus: 'paid',
        paymentAmount: price.amount,
        paymentMethod: data.method,
        paymentReference: reference,
        paymentRecordId: paymentRef.id,
        paymentRecordedAt: now,
        paymentRecordedBy: user.uid,
        updatedAt: FieldValue.serverTimestamp(),
      })
    })
    return { bookingId, paymentId: paymentRef.id, status: 'paid' }
  }

  if (Object.keys(data).some((key) => !['bookingId', 'action'].includes(key))) {
    throw new ApiError(400, 'invalid-argument', 'Refund data contains unsupported fields.')
  }
  await db.runTransaction(async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef)
    if (!bookingSnapshot.exists) {
      throw new ApiError(404, 'not-found', 'This booking could not be found.')
    }
    const booking = bookingSnapshot.data()
    if (!booking) {
      throw new ApiError(409, 'failed-precondition', 'This booking could not be read.')
    }
    if (booking.paymentStatus !== 'paid' || typeof booking.paymentRecordId !== 'string') {
      throw new ApiError(409, 'failed-precondition', 'Only a recorded payment can be marked refunded.')
    }
    const paymentRef = db.collection('payments').doc(booking.paymentRecordId)
    const paymentSnapshot = await transaction.get(paymentRef)
    const payment = paymentSnapshot.data()
    if (!paymentSnapshot.exists || !payment || payment.bookingId !== bookingId
      || payment.status !== 'paid') {
      throw new ApiError(409, 'failed-precondition', 'The saved payment record is unavailable or already refunded.')
    }
    const now = Timestamp.now()
    transaction.update(paymentRef, {
      status: 'refunded',
      refundedAt: now,
      refundedBy: user.uid,
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.update(bookingRef, {
      paymentStatus: 'refunded',
      paymentRecordedAt: now,
      paymentRecordedBy: user.uid,
      updatedAt: FieldValue.serverTimestamp(),
    })
  })
  return { bookingId, status: 'refunded' }
}
