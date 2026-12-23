import {
  Timestamp,
  collection,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import type { CustomerProfile } from '../customer/types'
import type { BookingDocument, BookingStatusHistoryEntry } from '../firestore/types'
import type { HomeVisitAddress, HomeVisitServiceArea } from '../booking/types'
import type { ServiceInput } from '../services/serviceSchema'
import type { ServicePrice } from '../services/types'
import { validateServiceInput } from '../services/serviceSchema'
import { callBookingAction, recordOfflinePayment, type BookingActionDetails, type OfflinePaymentInput } from '../booking/bookingCallableService'
import { firestoreDb } from '../../lib/firebase'
import { FirebaseServiceError, toFirebaseServiceError } from '../../lib/firebaseErrors'

export type AdminBookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'rejected'

export type AdminBooking = Omit<
  BookingDocument,
  'status' | 'createdAt' | 'homeVisitAddress' | 'servicePriceSnapshot' | 'durationMinutesSnapshot'
    | 'statusHistory' | 'paymentStatus' | 'paymentAmount'
> & {
  id: string
  status: AdminBookingStatus
  createdAt: Timestamp | null
  homeVisitAddress: HomeVisitAddress | null
  servicePriceSnapshot: ServicePrice | null
  durationMinutesSnapshot: number | null
  statusHistory: BookingStatusHistoryEntry[]
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  paymentAmount: number | null
}

export type AdminService = ServiceInput & { id: string }

export type AdminCustomer = CustomerProfile

export type BusinessSettings = {
  displayName: string
  contactPerson: string
  phone: string
  email: string
  whatsapp: string
  contactAddress: string
  socialLinks: Record<string, string>
  address: string
  businessHours: Record<string, string>
  availableTimes: string[]
  unavailableDates: string[]
  unavailableTimes: string[]
  travelBufferMinutes: number
  serviceAreas: HomeVisitServiceArea[]
  isBookingOpen: boolean
}

export type AdminBookingAction = 'confirm' | 'reject' | 'cancel' | 'in_progress' | 'complete'

const serviceFields = [
  'categoryId',
  'categoryName',
  'name',
  'description',
  'durationMinutes',
  'price',
  'coverImageURL',
  'isPublished',
  'sortOrder',
] as const

const bookingStatuses: AdminBookingStatus[] = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rejected']
const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function requireFirestore() {
  if (!firestoreDb) {
    throw new FirebaseServiceError('Firebase Firestore is not configured.')
  }
  return firestoreDb
}

function asFields(value: unknown, label: string): DocumentData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new FirebaseServiceError(`${label} has an invalid data shape.`)
  }
  return value as DocumentData
}

function requiredString(fields: DocumentData, key: string) {
  const value = fields[key]
  if (typeof value !== 'string') {
    throw new FirebaseServiceError(`Firestore document has an invalid ${key} field.`)
  }
  return value
}

function nullableString(fields: DocumentData, key: string) {
  const value = fields[key]
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value !== 'string') {
    throw new FirebaseServiceError(`Firestore document has an invalid ${key} field.`)
  }
  return value
}

function parseHomeVisitAddress(value: unknown): HomeVisitAddress | null {
  if (value === null || value === undefined) {
    return null
  }
  const fields = asFields(value, 'Home-visit address')
  const address = {
    addressLine: requiredString(fields, 'addressLine'),
    locality: requiredString(fields, 'locality'),
    city: requiredString(fields, 'city'),
    pincode: requiredString(fields, 'pincode'),
    landmark: nullableString(fields, 'landmark'),
  }
  if (address.addressLine.length < 5 || address.addressLine.length > 200
    || address.locality.length < 2 || address.locality.length > 100
    || address.city.length < 2 || address.city.length > 100
    || !/^\d{6}$/.test(address.pincode)
    || (address.landmark !== null && address.landmark.length > 100)) {
    throw new FirebaseServiceError('Booking has an invalid home-visit address.')
  }
  return address
}

function parsePrice(value: unknown): ServicePrice | null {
  if (value === null || value === undefined) {
    return null
  }
  const fields = asFields(value, 'Service price snapshot')
  if (typeof fields.amount !== 'number' || !Number.isFinite(fields.amount) || fields.amount < 0
    || typeof fields.currency !== 'string' || !/^[A-Z]{3}$/.test(fields.currency)) {
    throw new FirebaseServiceError('Booking has an invalid service price snapshot.')
  }
  return { amount: fields.amount, currency: fields.currency }
}

function parseStatusHistory(value: unknown): BookingStatusHistoryEntry[] {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value)) {
    throw new FirebaseServiceError('Booking has an invalid status history.')
  }
  return value.map((entry) => {
    const fields = asFields(entry, 'Booking status history entry')
    if (!bookingStatuses.includes(fields.status)
      || !(fields.changedAt instanceof Timestamp)
      || typeof fields.changedBy !== 'string'
      || (fields.actorRole !== 'admin' && fields.actorRole !== 'customer')
      || (fields.reason !== null && typeof fields.reason !== 'string')) {
      throw new FirebaseServiceError('Booking has an invalid status history entry.')
    }
    return {
      status: fields.status,
      changedAt: fields.changedAt,
      changedBy: fields.changedBy,
      actorRole: fields.actorRole,
      reason: fields.reason,
    }
  })
}

function parseAdminBooking(id: string, fields: DocumentData): AdminBooking {
  if (!bookingStatuses.includes(fields.status)) {
    throw new FirebaseServiceError(`Booking ${id} has an unsupported status.`)
  }
  if (fields.createdAt != null && !(fields.createdAt instanceof Timestamp)) {
    throw new FirebaseServiceError(`Booking ${id} has an invalid createdAt timestamp.`)
  }

  const cancellationRequest = fields.cancellationRequest
  if (cancellationRequest != null
    && (typeof cancellationRequest !== 'object'
      || typeof cancellationRequest.reason !== 'string'
      || cancellationRequest.status !== 'requested'
      || !(cancellationRequest.requestedAt instanceof Timestamp))) {
    throw new FirebaseServiceError(`Booking ${id} has an invalid cancellation request.`)
  }

  const paymentStatus = fields.paymentStatus ?? 'unpaid'
  if (paymentStatus !== 'unpaid' && paymentStatus !== 'paid' && paymentStatus !== 'refunded') {
    throw new FirebaseServiceError(`Booking ${id} has an invalid payment status.`)
  }
  const paymentAmount = fields.paymentAmount
  if (paymentAmount !== undefined && paymentAmount !== null
    && (typeof paymentAmount !== 'number' || !Number.isFinite(paymentAmount) || paymentAmount < 0)) {
    throw new FirebaseServiceError(`Booking ${id} has an invalid payment amount.`)
  }
  const paymentMethod = fields.paymentMethod
  if (paymentMethod !== undefined && paymentMethod !== null
    && paymentMethod !== 'pay_after_service' && paymentMethod !== 'UPI' && paymentMethod !== 'Cash') {
    throw new FirebaseServiceError(`Booking ${id} has an invalid payment method.`)
  }
  const durationMinutesSnapshot = fields.durationMinutesSnapshot
  if (durationMinutesSnapshot !== undefined && durationMinutesSnapshot !== null
    && (typeof durationMinutesSnapshot !== 'number' || !Number.isInteger(durationMinutesSnapshot)
      || durationMinutesSnapshot < 1 || durationMinutesSnapshot > 1440)) {
    throw new FirebaseServiceError(`Booking ${id} has an invalid duration snapshot.`)
  }

  return {
    id,
    customerId: requiredString(fields, 'customerId'),
    customerName: requiredString(fields, 'customerName'),
    customerEmail: requiredString(fields, 'customerEmail'),
    customerPhone: requiredString(fields, 'customerPhone'),
    serviceId: requiredString(fields, 'serviceId'),
    serviceName: requiredString(fields, 'serviceName'),
    serviceIds: Array.isArray(fields.serviceIds) ? fields.serviceIds.filter((id): id is string => typeof id === 'string') : undefined,
    servicesSnapshot: Array.isArray(fields.servicesSnapshot) ? fields.servicesSnapshot.flatMap((value) => {
      const service = asFields(value, `Booking ${id} service snapshot`)
      const price = service.servicePriceSnapshot
      if (typeof service.serviceId !== 'string' || typeof service.serviceName !== 'string' || !price) return []
      const servicePriceSnapshot = parsePrice(price)
      if (!servicePriceSnapshot) return []
      return [{
        serviceId: service.serviceId,
        serviceName: service.serviceName,
        servicePriceSnapshot,
        durationMinutesSnapshot: typeof service.durationMinutesSnapshot === 'number' ? service.durationMinutesSnapshot : null,
      }]
    }) : undefined,
    appointmentDate: requiredString(fields, 'appointmentDate'),
    preferredTime: requiredString(fields, 'preferredTime'),
    homeVisitAddress: parseHomeVisitAddress(fields.homeVisitAddress),
    servicePriceSnapshot: parsePrice(fields.servicePriceSnapshot),
    durationMinutesSnapshot: durationMinutesSnapshot ?? null,
    confirmedDate: nullableString(fields, 'confirmedDate'),
    confirmedTime: nullableString(fields, 'confirmedTime'),
    confirmedEndTime: nullableString(fields, 'confirmedEndTime'),
    areaReviewRequired: fields.areaReviewRequired === true,
    scheduleReviewRequired: fields.scheduleReviewRequired === true,
    areaReviewReviewedBy: nullableString(fields, 'areaReviewReviewedBy'),
    areaReviewReviewedAt: fields.areaReviewReviewedAt instanceof Timestamp ? fields.areaReviewReviewedAt : null,
    scheduleReviewReviewedBy: nullableString(fields, 'scheduleReviewReviewedBy'),
    scheduleReviewReviewedAt: fields.scheduleReviewReviewedAt instanceof Timestamp ? fields.scheduleReviewReviewedAt : null,
    rejectionReason: nullableString(fields, 'rejectionReason'),
    cancellationReason: nullableString(fields, 'cancellationReason'),
    specialInstructions: requiredString(fields, 'specialInstructions'),
    referenceImagePath: fields.referenceImagePath == null ? null : requiredString(fields, 'referenceImagePath'),
    status: fields.status,
    statusHistory: parseStatusHistory(fields.statusHistory),
    paymentStatus,
    paymentAmount: paymentAmount ?? null,
    paymentMethod: paymentMethod ?? null,
    paymentReference: nullableString(fields, 'paymentReference'),
    paymentRecordId: nullableString(fields, 'paymentRecordId'),
    paymentRecordedAt: fields.paymentRecordedAt instanceof Timestamp ? fields.paymentRecordedAt : null,
    paymentRecordedBy: nullableString(fields, 'paymentRecordedBy'),
    cancellationRequest: cancellationRequest ?? null,
    createdAt: fields.createdAt ?? null,
    updatedAt: fields.updatedAt,
  }
}

function parseAdminService(id: string, fields: DocumentData): AdminService {
  const input = Object.fromEntries(serviceFields.map((key) => [key, fields[key]]))
  return { ...validateServiceInput(input), id }
}

function parseAdminCustomer(uid: string, fields: DocumentData): AdminCustomer {
  if (fields.uid !== uid || (fields.role !== 'customer' && fields.role !== 'admin')) {
    throw new FirebaseServiceError(`Customer profile ${uid} has an invalid identity or role.`)
  }
  return {
    uid,
    fullName: typeof fields.fullName === 'string' ? fields.fullName : null,
    email: requiredString(fields, 'email'),
    phoneNumber: typeof fields.phoneNumber === 'string' ? fields.phoneNumber : null,
    photoURL: typeof fields.photoURL === 'string' ? fields.photoURL : null,
    role: fields.role,
    createdAt: fields.createdAt instanceof Timestamp ? fields.createdAt.toDate().toISOString() : null,
    updatedAt: fields.updatedAt instanceof Timestamp ? fields.updatedAt.toDate().toISOString() : null,
  }
}

function parseServiceAreas(value: unknown): HomeVisitServiceArea[] {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value)) {
    throw new FirebaseServiceError('Service areas must be a list.')
  }
  return value.map((area) => {
    const fields = asFields(area, 'Service area')
    const locality = requiredString(fields, 'locality')
    const city = requiredString(fields, 'city')
    if (!Array.isArray(fields.pincodes) || fields.pincodes.length === 0
      || fields.pincodes.some((pincode) => typeof pincode !== 'string' || !/^\d{6}$/.test(pincode))) {
      throw new FirebaseServiceError('Each service area needs one or more valid six-digit pincodes.')
    }
    return { locality, city, pincodes: fields.pincodes }
  })
}

function parseSettings(fields: DocumentData, privateFields: DocumentData = {}): BusinessSettings {
  const rawHours = fields.businessHours
  const businessHours: Record<string, string> = {}
  if (rawHours !== undefined) {
    if (typeof rawHours !== 'object' || rawHours === null || Array.isArray(rawHours)) {
      throw new FirebaseServiceError('Business hours must be a day-to-hours map.')
    }
    for (const [day, value] of Object.entries(rawHours)) {
      if (!weekdays.includes(day) || typeof value !== 'string') {
        throw new FirebaseServiceError('Business hours contain an unsupported day or value.')
      }
      businessHours[day] = value
    }
  }

  const availableTimes = fields.availableTimes ?? []
  if (!Array.isArray(availableTimes)
    || availableTimes.some((time) => typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    throw new FirebaseServiceError('Available times must be valid 24-hour times.')
  }
  const unavailableDates = fields.unavailableDates ?? []
  if (!Array.isArray(unavailableDates)
    || unavailableDates.some((date) => typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    throw new FirebaseServiceError('Unavailable dates must use YYYY-MM-DD format.')
  }

  return {
    displayName: typeof fields.displayName === 'string' ? fields.displayName : 'Quietly Creation',
    contactPerson: typeof fields.contactPerson === 'string' ? fields.contactPerson : '',
    phone: typeof fields.phone === 'string' ? fields.phone : '',
    email: typeof fields.email === 'string' ? fields.email : '',
    address: typeof privateFields.address === 'string'
      ? privateFields.address
      : typeof fields.address === 'string' ? fields.address : '',
    businessHours,
    availableTimes,
    unavailableDates,
    unavailableTimes: Array.isArray(fields.unavailableTimes)
      ? fields.unavailableTimes.filter((time): time is string => typeof time === 'string'
        && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time)
        && isValidDateKey(time.slice(0, 10)))
      : [],
    travelBufferMinutes: typeof fields.travelBufferMinutes === 'number'
      ? Math.max(180, fields.travelBufferMinutes)
      : 180,
    whatsapp: typeof fields.whatsapp === 'string' ? fields.whatsapp : '',
    contactAddress: typeof fields.contactAddress === 'string' ? fields.contactAddress : '',
    socialLinks: typeof fields.socialLinks === 'object' && fields.socialLinks !== null ? fields.socialLinks as Record<string, string> : {},
    serviceAreas: parseServiceAreas(fields.serviceAreas),
    isBookingOpen: fields.isBookingOpen !== false,
  }
}

export function subscribeAdminBookings(
  onData: (bookings: AdminBooking[]) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    query(collection(db, 'bookings'), orderBy('createdAt', 'desc')),
    (snapshot) => {
      try {
        onData(snapshot.docs.map((item) => parseAdminBooking(item.id, item.data())))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to read booking requests.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for booking requests.')),
  )
}

export function subscribeAdminServices(
  onData: (services: AdminService[]) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    query(collection(db, 'services'), orderBy('sortOrder')),
    (snapshot) => {
      try {
        onData(snapshot.docs.map((item) => parseAdminService(item.id, item.data())))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to read services.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for services.')),
  )
}

export function subscribeAdminCustomers(
  onData: (customers: AdminCustomer[]) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    query(collection(db, 'users'), orderBy('createdAt', 'desc')),
    (snapshot) => {
      try {
        onData(snapshot.docs.map((item) => parseAdminCustomer(item.id, item.data())))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to read customer accounts.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for customer accounts.')),
  )
}

export function subscribeAdminSettings(
  onData: (settings: BusinessSettings) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  let publicSettings: DocumentData = {}
  let privateSettings: DocumentData = {}
  let publicLoaded = false
  let privateLoaded = false
  const publish = () => {
    if (!publicLoaded || !privateLoaded) {
      return
    }
    try {
      onData(parseSettings(publicSettings, privateSettings))
    } catch (error) {
      onError(toFirebaseServiceError(error, 'Unable to read business settings.'))
    }
  }
  const publicUnsubscribe = onSnapshot(
    doc(db, 'settings', 'public'),
    (snapshot) => {
      publicSettings = snapshot.exists() ? snapshot.data() : {}
      publicLoaded = true
      publish()
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for business settings.')),
  )
  const privateUnsubscribe = onSnapshot(
    doc(db, 'settings', 'private'),
    (snapshot) => {
      privateSettings = snapshot.exists() ? snapshot.data() : {}
      privateLoaded = true
      publish()
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for private business settings.')),
  )
  return () => {
    publicUnsubscribe()
    privateUnsubscribe()
  }
}

export async function saveBusinessSettings(settings: BusinessSettings) {
  const db = requireFirestore()
  const displayName = settings.displayName.trim()
  const contactPerson = settings.contactPerson.trim()
  const phone = settings.phone.trim()
  const email = settings.email.trim()
  const address = settings.address.trim()
  if (!displayName || displayName.length > 120 || contactPerson.length > 120
    || phone.length > 30 || email.length > 254 || address.length > 500
    || settings.whatsapp.trim().length > 30 || settings.contactAddress.trim().length > 500) {
    throw new FirebaseServiceError('Check that the business name, phone, email and private address are within their allowed lengths.')
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new FirebaseServiceError('Enter a valid contact email address.')
  }
  for (const url of Object.values(settings.socialLinks)) {
    if (url && (url.length > 2048 || !/^https:\/\//i.test(url))) {
      throw new FirebaseServiceError('Social links must use secure https URLs.')
    }
  }

  const businessHours = Object.fromEntries(
    Object.entries(settings.businessHours)
      .filter(([day, hours]) => weekdays.includes(day) && hours.trim())
      .map(([day, hours]) => [day, hours.trim()]),
  )
  for (const hours of Object.values(businessHours)) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(hours)
    if (hours !== 'Closed' && (!match
      || Number(match[3]) * 60 + Number(match[4]) <= Number(match[1]) * 60 + Number(match[2]))) {
      throw new FirebaseServiceError('Enter working hours as HH:MM-HH:MM or Closed.')
    }
  }

  const availableTimes = [...new Set(settings.availableTimes)].sort()
  if (availableTimes.some((time) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    throw new FirebaseServiceError('Enter preferred times using 24-hour HH:MM format.')
  }
  const unavailableDates = [...new Set(settings.unavailableDates)]
  if (unavailableDates.some((date) => !isValidDateKey(date))) {
    throw new FirebaseServiceError('Enter unavailable dates using YYYY-MM-DD format.')
  }
  const unavailableTimes = [...new Set(settings.unavailableTimes)]
  if (unavailableTimes.some((time) => !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time)
    || !isValidDateKey(time.slice(0, 10)))) {
    throw new FirebaseServiceError('Blocked date and time entries must use YYYY-MM-DDTHH:MM format.')
  }
  if (!Number.isInteger(settings.travelBufferMinutes) || settings.travelBufferMinutes < 180
    || settings.travelBufferMinutes > 1440) {
    throw new FirebaseServiceError('The appointment buffer must be between 180 and 1440 minutes.')
  }
  const serviceAreas = settings.serviceAreas.map((area) => {
    const locality = area.locality.trim()
    const city = area.city.trim()
    const pincodes = [...new Set(area.pincodes.map((pincode) => pincode.trim()))]
    if (locality.length < 2 || locality.length > 100 || city.length < 2 || city.length > 100
      || pincodes.length === 0 || pincodes.some((pincode) => !/^\d{6}$/.test(pincode))) {
      throw new FirebaseServiceError('Each service area needs a locality, city and at least one valid six-digit pincode.')
    }
    return { locality, city, pincodes }
  })

  try {
    const batch = writeBatch(db)
    batch.set(doc(db, 'settings', 'public'), {
      isPublished: true,
      displayName,
      contactPerson,
      phone,
      email,
      whatsapp: settings.whatsapp.trim(),
      contactAddress: settings.contactAddress.trim(),
      socialLinks: Object.fromEntries(Object.entries(settings.socialLinks).map(([key, value]) => [key, value.trim()])),
      address: deleteField(),
      businessHours,
      availableTimes,
      unavailableDates,
      unavailableTimes,
      travelBufferMinutes: settings.travelBufferMinutes,
      serviceAreas,
      isBookingOpen: settings.isBookingOpen,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    batch.set(doc(db, 'settings', 'private'), {
      address,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    await batch.commit()
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to save business settings.')
  }
}

export async function updateAdminBookingStatus(
  bookingId: string,
  action: AdminBookingAction,
  details: BookingActionDetails = {},
) {
  if (!bookingId.trim()) {
    throw new FirebaseServiceError('A booking ID is required.')
  }
  return callBookingAction(bookingId, action, details)
}

export async function recordAdminOfflinePayment(input: OfflinePaymentInput) {
  return recordOfflinePayment(input)
}
