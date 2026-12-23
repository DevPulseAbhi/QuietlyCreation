import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore'
import type { User } from 'firebase/auth'
import type {
  CustomerBooking,
  CustomerBookingPaymentMethod,
  CustomerBookingPaymentStatus,
  CustomerBookingStatus,
  CustomerBookingStatusHistoryEntry,
  CustomerDataService,
  CustomerProfile,
  CustomerProfileUpdate,
} from '../customer/types'
import type { HomeVisitAddress, HomeVisitServiceArea } from '../booking/types'
import type {
  ApprovedGalleryItem,
  ApprovedReview,
  PublishedService,
} from './types'
import { parsePublishedService } from '../services/serviceSchema'
import { firestoreDb } from '../../lib/firebase'
import {
  FirebaseServiceError,
  getFirebaseErrorCode,
  toFirebaseServiceError,
} from '../../lib/firebaseErrors'

type DocumentFields = Record<string, unknown>

function requireFirestore(): Firestore {
  if (!firestoreDb) {
    throw new FirebaseServiceError('Firebase is not configured. Add the required Firebase web values to .env.local.')
  }
  return firestoreDb
}

function requiredString(fields: DocumentFields, key: string) {
  const value = fields[key]
  if (typeof value !== 'string') {
    throw new FirebaseServiceError(`Firestore document is missing a valid ${key} field.`)
  }
  return value
}

function nullableString(fields: DocumentFields, key: string) {
  const value = fields[key]
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value !== 'string') {
    throw new FirebaseServiceError(`Firestore document has an invalid ${key} field.`)
  }
  return value
}

function dateToIso(value: unknown) {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString()
  }
  if (typeof value === 'string') {
    return value
  }
  return null
}

function toCustomerProfile(uid: string, fields: DocumentFields): CustomerProfile {
  if (fields.uid !== uid) {
    throw new FirebaseServiceError('The customer profile ID does not match its document ID.')
  }
  if (fields.role !== 'customer' && fields.role !== 'admin') {
    throw new FirebaseServiceError('The customer profile has an invalid role.')
  }

  return {
    uid,
    fullName: nullableString(fields, 'fullName'),
    email: requiredString(fields, 'email'),
    phoneNumber: nullableString(fields, 'phoneNumber'),
    photoURL: nullableString(fields, 'photoURL'),
    role: fields.role,
    createdAt: dateToIso(fields.createdAt),
    updatedAt: dateToIso(fields.updatedAt),
  }
}

export async function getUserProfile(uid: string): Promise<CustomerProfile | null> {
  const db = requireFirestore()
  try {
    const snapshot = await getDoc(doc(db, 'users', uid))
    return snapshot.exists() ? toCustomerProfile(snapshot.id, snapshot.data()) : null
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to load your customer profile.')
  }
}

export async function ensureUserProfile(user: User, fallbackName?: string): Promise<CustomerProfile> {
  const db = requireFirestore()
  if (!user.email) {
    throw new FirebaseServiceError('A valid email address is required to create a customer profile.')
  }

  const userRef = doc(db, 'users', user.uid)
  const fullName = fallbackName?.trim() || user.displayName || null

  try {
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(userRef)
      if (snapshot.exists()) {
        toCustomerProfile(snapshot.id, snapshot.data())
        return
      }

      transaction.set(userRef, {
        uid: user.uid,
        fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        photoURL: user.photoURL,
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    })
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to create your customer profile in Firestore.')
  }

  const profile = await getUserProfile(user.uid)
  if (!profile) {
    throw new FirebaseServiceError('The customer profile was not available after it was created.')
  }
  return profile
}

export async function updateUserProfile(uid: string, changes: CustomerProfileUpdate) {
  const db = requireFirestore()
  const fullName = changes.fullName.trim()
  if (fullName.length < 2 || fullName.length > 100) {
    throw new FirebaseServiceError('Your name must be between 2 and 100 characters.')
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName,
      phoneNumber: changes.phoneNumber.trim() || null,
      updatedAt: serverTimestamp(),
    })
    const profile = await getUserProfile(uid)
    if (!profile) {
      throw new FirebaseServiceError('Your customer profile could not be found after updating.')
    }
    return profile
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to update your customer profile.')
  }
}

function toCustomerBooking(id: string, fields: DocumentFields): CustomerBooking {
  const status = fields.status
  if (!isCustomerBookingStatus(status)) {
    throw new FirebaseServiceError('A booking has an unsupported status and cannot be displayed.')
  }
  const preferredDate = requiredString(fields, 'appointmentDate')
  const preferredTime = requiredString(fields, 'preferredTime')
  const confirmedDate = nullableString(fields, 'confirmedDate')
  const confirmedTime = nullableString(fields, 'confirmedTime')
  const confirmedEndTime = nullableString(fields, 'confirmedEndTime')
  const price = fields.servicePriceSnapshot === undefined || fields.servicePriceSnapshot === null
    ? null
    : asDocumentFields(fields.servicePriceSnapshot)
  if (price && (typeof price.amount !== 'number' || !Number.isFinite(price.amount) || price.amount < 0
    || typeof price.currency !== 'string' || !/^[A-Z]{3}$/.test(price.currency))) {
    throw new FirebaseServiceError('A booking has an invalid service price snapshot.')
  }
  const paymentStatus = fields.paymentStatus ?? 'unpaid'
  if (!isPaymentStatus(paymentStatus)) {
    throw new FirebaseServiceError('A booking has an unsupported payment status.')
  }
  const paymentMethod = fields.paymentMethod
  if (paymentMethod !== undefined && paymentMethod !== null
    && paymentMethod !== 'pay_after_service' && paymentMethod !== 'UPI' && paymentMethod !== 'Cash') {
    throw new FirebaseServiceError('A booking has an unsupported payment method.')
  }
  const paymentAmount = fields.paymentAmount
  if (paymentAmount !== undefined && paymentAmount !== null
    && (typeof paymentAmount !== 'number' || !Number.isFinite(paymentAmount) || paymentAmount < 0)) {
    throw new FirebaseServiceError('A booking has an invalid payment amount.')
  }
  const rawHistory = fields.statusHistory ?? []
  if (!Array.isArray(rawHistory)) {
    throw new FirebaseServiceError('A booking has invalid status history.')
  }
  const statusHistory: CustomerBookingStatusHistoryEntry[] = rawHistory.map((entry) => {
    const historyFields = asDocumentFields(entry)
    if (!isCustomerBookingStatus(historyFields.status)
      || typeof historyFields.changedBy !== 'string'
      || (historyFields.actorRole !== 'admin' && historyFields.actorRole !== 'customer')
      || (historyFields.reason !== null && typeof historyFields.reason !== 'string')) {
      throw new FirebaseServiceError('A booking has an invalid status-history entry.')
    }
    return {
      status: historyFields.status,
      changedAt: dateToIso(historyFields.changedAt),
      changedBy: historyFields.changedBy,
      actorRole: historyFields.actorRole,
      reason: historyFields.reason,
    }
  })

  return {
    id,
    serviceId: nullableString(fields, 'serviceId'),
    services: Array.isArray(fields.servicesSnapshot) ? fields.servicesSnapshot.flatMap((value) => {
      const service = asDocumentFields(value)
      const priceSnapshot = service.servicePriceSnapshot
      if (typeof service.serviceId !== 'string' || typeof service.serviceName !== 'string'
        || !priceSnapshot || typeof priceSnapshot !== 'object') return []
      const priceFields = asDocumentFields(priceSnapshot)
      if (typeof priceFields.amount !== 'number' || typeof priceFields.currency !== 'string') return []
      return [{
        id: service.serviceId,
        name: service.serviceName,
        priceAmount: priceFields.amount,
        priceCurrency: priceFields.currency,
        durationMinutes: typeof service.durationMinutesSnapshot === 'number' ? service.durationMinutesSnapshot : null,
      }]
    }) : undefined,
    serviceName: requiredString(fields, 'serviceName'),
    appointmentDate: confirmedDate ?? preferredDate,
    preferredDate,
    preferredTime,
    confirmedDate,
    confirmedTime,
    confirmedEndTime,
    startTime: confirmedTime ?? preferredTime,
    endTime: confirmedEndTime,
    status,
    homeVisitAddress: parseCustomerHomeVisitAddress(fields.homeVisitAddress),
    priceAmount: price?.amount as number | undefined ?? null,
    priceCurrency: price?.currency as string | undefined ?? null,
    areaReviewRequired: fields.areaReviewRequired === true,
    scheduleReviewRequired: fields.scheduleReviewRequired === true,
    paymentStatus,
    paymentAmount: paymentAmount ?? null,
    paymentMethod: paymentMethod as CustomerBookingPaymentMethod | null | undefined ?? null,
    paymentReference: nullableString(fields, 'paymentReference'),
    rejectionReason: nullableString(fields, 'rejectionReason'),
    cancellationReason: nullableString(fields, 'cancellationReason'),
    statusHistory,
  }
}

function parseCustomerHomeVisitAddress(value: unknown): HomeVisitAddress | null {
  if (value === undefined || value === null) {
    return null
  }
  const fields = asDocumentFields(value)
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
    throw new FirebaseServiceError('A booking has an invalid home-visit address.')
  }
  return address
}

export async function listCustomerBookings(uid: string): Promise<CustomerBooking[]> {
  const db = requireFirestore()
  try {
    const bookingsQuery = query(collection(db, 'bookings'), where('customerId', '==', uid))
    const snapshot = await getDocs(bookingsQuery)
    return snapshot.docs.map((booking) => toCustomerBooking(booking.id, booking.data()))
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to load your appointments.')
  }
}

function isCustomerBookingStatus(status: unknown): status is CustomerBookingStatus {
  return status === 'pending' || status === 'confirmed' || status === 'in_progress' || status === 'completed'
    || status === 'cancelled' || status === 'rejected'
}

function isPaymentStatus(status: unknown): status is CustomerBookingPaymentStatus {
  return status === 'unpaid' || status === 'paid' || status === 'refunded'
}

export async function requestBookingCancellation(uid: string, bookingId: string, reason: string) {
  const db = requireFirestore()
  const trimmedReason = reason.trim()
  if (trimmedReason.length < 5 || trimmedReason.length > 300) {
    throw new FirebaseServiceError('Please provide a cancellation reason between 5 and 300 characters.')
  }

  try {
    await runTransaction(db, async (transaction) => {
      const bookingRef = doc(db, 'bookings', bookingId)
      const snapshot = await transaction.get(bookingRef)
      if (!snapshot.exists()) {
        throw new FirebaseServiceError('This appointment could not be found.')
      }

      const fields = snapshot.data()
      if (fields.customerId !== uid) {
        throw new FirebaseServiceError('You can only request changes to your own appointments.')
      }
      if (fields.status !== 'pending' && fields.status !== 'confirmed') {
        throw new FirebaseServiceError('Cancellation requests are not available for this appointment status.')
      }
      if (fields.cancellationRequest && typeof fields.cancellationRequest === 'object'
        && 'status' in fields.cancellationRequest
        && fields.cancellationRequest.status === 'requested') {
        throw new FirebaseServiceError('A cancellation request has already been sent for this appointment.')
      }

      transaction.update(bookingRef, {
        cancellationRequest: {
          reason: trimmedReason,
          status: 'requested',
          requestedAt: serverTimestamp(),
        },
      })
    })
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to send your cancellation request.')
  }
}

function asDocumentFields(value: unknown): DocumentFields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new FirebaseServiceError('A Firestore document has an invalid data shape.')
  }
  return value as DocumentFields
}

export async function listPublishedServices(): Promise<PublishedService[]> {
  const db = requireFirestore()
  try {
    const publishedQuery = query(collection(db, 'services'), where('isPublished', '==', true))
    const snapshot = await getDocs(publishedQuery)
    return snapshot.docs
      .map((service) => parsePublishedService(service.id, service.data()))
      .sort((left, right) => left.sortOrder - right.sortOrder)
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to load published services.')
  }
}

export function subscribePublishedServices(
  onData: (services: PublishedService[]) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    query(collection(db, 'services'), where('isPublished', '==', true)),
    (snapshot) => {
      try {
        onData(snapshot.docs
          .map((service) => parsePublishedService(service.id, service.data()))
          .sort((left, right) => left.sortOrder - right.sortOrder))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to load published services.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for published services.')),
  )
}

export async function listApprovedReviews(): Promise<ApprovedReview[]> {
  try {
    const response = await fetch('/api/reviews/list', { method: 'GET', credentials: 'omit' })
    const result = await response.json().catch(() => null) as { reviews?: unknown; error?: { message?: string } } | null
    if (!response.ok || !Array.isArray(result?.reviews)) {
      throw new FirebaseServiceError(result?.error?.message ?? 'Unable to load approved reviews.')
    }
    return result.reviews.map((item): ApprovedReview => {
      const review = asDocumentFields(item)
      if (typeof review.rating !== 'number' || review.rating < 1 || review.rating > 5
        || typeof review.verifiedBooking !== 'boolean') {
        throw new FirebaseServiceError('A published review has invalid display data.')
      }
      return {
        id: requiredString(review, 'id'),
        authorName: 'Verified customer',
        rating: review.rating,
        title: typeof review.title === 'string' ? review.title : '',
        serviceName: typeof review.serviceName === 'string' ? review.serviceName : 'Service',
        text: requiredString(review, 'text'),
        verifiedBooking: review.verifiedBooking,
        createdAt: typeof review.createdAt === 'string' ? review.createdAt : null,
      }
    })
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to load approved reviews.')
  }
}

function toApprovedGalleryItem(id: string, value: unknown): ApprovedGalleryItem {
  const fields = asDocumentFields(value)
  if (typeof fields.isFeatured !== 'boolean' || typeof fields.sortOrder !== 'number') {
    throw new FirebaseServiceError('A published gallery item has invalid display data.')
  }

  return {
    id,
    title: requiredString(fields, 'title'),
    description: requiredString(fields, 'description'),
    altText: requiredString(fields, 'altText'),
    imageURL: requiredString(fields, 'imageURL'),
    categoryId: requiredString(fields, 'categoryId'),
    isFeatured: fields.isFeatured,
    sortOrder: fields.sortOrder,
    createdAt: dateToIso(fields.createdAt),
  }
}

export async function listApprovedGalleryItems(): Promise<ApprovedGalleryItem[]> {
  const db = requireFirestore()
  try {
    const approvedQuery = query(collection(db, 'gallery'), where('status', '==', 'approved'))
    const snapshot = await getDocs(approvedQuery)
    return snapshot.docs
      .map((item) => toApprovedGalleryItem(item.id, item.data()))
      .sort((left, right) => left.sortOrder - right.sortOrder)
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to load approved gallery items.')
  }
}

export function subscribeApprovedGalleryItems(
  onData: (items: ApprovedGalleryItem[]) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    query(collection(db, 'gallery'), where('status', '==', 'approved')),
    (snapshot) => {
      try {
        onData(snapshot.docs
          .map((item) => toApprovedGalleryItem(item.id, item.data()))
          .sort((left, right) => left.sortOrder - right.sortOrder))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to load approved gallery items.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for approved gallery items.')),
  )
}

export type PublicBusinessSettings = {
  displayName: string
  contactPerson: string
  phone: string
  email: string
  whatsapp: string
  contactAddress: string
  socialLinks: Record<string, string>
  businessHours: Record<string, string>
  availableTimes: string[]
  unavailableDates: string[]
  unavailableTimes: string[]
  travelBufferMinutes: number
  serviceAreas: HomeVisitServiceArea[]
  isBookingOpen: boolean
}

function parsePublicSettings(fields: DocumentFields): PublicBusinessSettings | null {
  if (fields.isPublished !== true) {
    return null
  }
  const businessHours = asDocumentFields(fields.businessHours)
  const normalizedHours: Record<string, string> = {}
  for (const [day, hours] of Object.entries(businessHours)) {
    if (typeof hours !== 'string') {
      throw new FirebaseServiceError('Public business settings contain invalid hours.')
    }
    normalizedHours[day] = hours
  }
  const availableTimes = fields.availableTimes ?? []
  if (!Array.isArray(availableTimes) || availableTimes.some((time) => typeof time !== 'string')) {
    throw new FirebaseServiceError('Public business settings contain invalid available times.')
  }
  const unavailableDates = fields.unavailableDates ?? []
  if (!Array.isArray(unavailableDates)
    || unavailableDates.some((date) => typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    throw new FirebaseServiceError('Public business settings contain invalid unavailable dates.')
  }
  const unavailableTimes = fields.unavailableTimes ?? []
  if (!Array.isArray(unavailableTimes)
    || unavailableTimes.some((time) => typeof time !== 'string'
      || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    throw new FirebaseServiceError('Public business settings contain invalid unavailable times.')
  }
  const serviceAreasValue = fields.serviceAreas ?? []
  if (!Array.isArray(serviceAreasValue)) {
    throw new FirebaseServiceError('Public business settings contain invalid service areas.')
  }
  const serviceAreas: HomeVisitServiceArea[] = serviceAreasValue.map((area) => {
    const areaFields = asDocumentFields(area)
    const locality = requiredString(areaFields, 'locality')
    const city = requiredString(areaFields, 'city')
    if (!Array.isArray(areaFields.pincodes)
      || areaFields.pincodes.length === 0
      || areaFields.pincodes.some((pincode) => typeof pincode !== 'string' || !/^\d{6}$/.test(pincode))) {
      throw new FirebaseServiceError('A public service area has invalid pincodes.')
    }
    return { locality, city, pincodes: areaFields.pincodes }
  })

  return {
    displayName: requiredString(fields, 'displayName'),
    contactPerson: nullableString(fields, 'contactPerson') ?? '',
    phone: nullableString(fields, 'phone') ?? '',
    email: nullableString(fields, 'email') ?? '',
    whatsapp: nullableString(fields, 'whatsapp') ?? '',
    contactAddress: nullableString(fields, 'contactAddress') ?? '',
    socialLinks: asDocumentFields(fields.socialLinks) as Record<string, string>,
    businessHours: normalizedHours,
    availableTimes,
    unavailableDates,
    unavailableTimes,
    travelBufferMinutes: typeof fields.travelBufferMinutes === 'number'
      ? fields.travelBufferMinutes
      : 120,
    serviceAreas,
    isBookingOpen: fields.isBookingOpen !== false,
  }
}

export async function getPublicSettings() {
  const db = requireFirestore()
  try {
    const snapshot = await getDoc(doc(db, 'settings', 'public'))
    return snapshot.exists() ? parsePublicSettings(snapshot.data()) : null
  } catch (error) {
    logPublicSettingsReadError(error)
    throw toFirebaseServiceError(error, 'Unable to load public business settings.')
  }
}

function logPublicSettingsReadError(error: unknown) {
  if (!import.meta.env.DEV) {
    return
  }
  console.error('[firebase] Failed to read settings/public', {
    code: getFirebaseErrorCode(error) ?? 'unknown',
    message: error instanceof Error ? error.message : String(error),
  })
}

export function subscribePublicSettings(
  onData: (settings: PublicBusinessSettings | null) => void,
  onError: (error: Error) => void,
) {
  const db = requireFirestore()
  return onSnapshot(
    doc(db, 'settings', 'public'),
    (snapshot) => {
      try {
        onData(snapshot.exists() ? parsePublicSettings(snapshot.data()) : null)
      } catch (error) {
        logPublicSettingsReadError(error)
        onError(toFirebaseServiceError(error, 'Unable to load public business settings.'))
      }
    },
    (error) => {
      logPublicSettingsReadError(error)
      onError(toFirebaseServiceError(error, 'Unable to listen for public business settings.'))
    },
  )
}

export const firebaseCustomerDataService: CustomerDataService | undefined = firestoreDb
  ? {
      getProfile: getUserProfile,
      listBookings: listCustomerBookings,
      updateProfile: updateUserProfile,
      requestCancellation: requestBookingCancellation,
    }
  : undefined
