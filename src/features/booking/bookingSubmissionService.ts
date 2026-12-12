import { collection, doc } from 'firebase/firestore'
import { deleteObject, getMetadata, ref, uploadBytes } from 'firebase/storage'
import type { BookingDraft } from './types'
import type { ServiceCatalogItem } from '../services/types'
import type { ServicePrice } from '../services/types'
import { createBookingRequest } from './bookingCallableService'
import { firebaseAuth, firebaseStorage, firestoreDb } from '../../lib/firebase'
import { FirebaseServiceError, toFirebaseServiceError } from '../../lib/firebaseErrors'

const maxReferenceImageBytes = 5 * 1024 * 1024
const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/webp']

type BookingRequestInput = {
  customerId: string
  services: ServiceCatalogItem[]
  draft: BookingDraft
  attempt: BookingSubmissionAttempt
}

export type BookingSubmissionAttempt = {
  bookingId: string
  requestToken: string
}

export type BookingSubmissionResult = {
  bookingId: string
  priceSnapshot: ServicePrice
  areaReviewRequired: boolean
  scheduleReviewRequired: boolean
}

export function createBookingSubmissionAttempt(): BookingSubmissionAttempt {
  if (!firestoreDb) {
    throw new FirebaseServiceError('Firebase Firestore is not configured.')
  }
  return {
    bookingId: doc(collection(firestoreDb, 'bookings')).id,
    requestToken: crypto.randomUUID(),
  }
}

function validateBookingRequest({ customerId, services, draft }: BookingRequestInput) {
  if (!customerId || !firebaseAuth?.currentUser || firebaseAuth.currentUser.uid !== customerId) {
    throw new FirebaseServiceError('Sign in with a valid customer account before requesting a home visit.')
  }
  if (!services.length || services.some((service) => !service.id || service.isPlaceholder)) {
    throw new FirebaseServiceError('Choose at least one service from the current menu.')
  }
  if (draft.serviceIds.length !== services.length || services.some((service) => !draft.serviceIds.includes(service.id))) {
    throw new FirebaseServiceError('The selected services changed. Please select them again.')
  }
  if (draft.customerName.trim().length < 2 || draft.customerName.trim().length > 100) {
    throw new FirebaseServiceError('Your name must be between 2 and 100 characters.')
  }
  const phoneDigits = draft.phone.replace(/\D/g, '')
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    throw new FirebaseServiceError('Enter a phone number containing 7 to 15 digits.')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.appointmentDate)) {
    throw new FirebaseServiceError('Choose a valid date that is not in the past.')
  }
  const parsedDate = new Date(`${draft.appointmentDate}T00:00:00.000Z`)
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== draft.appointmentDate) {
    throw new FirebaseServiceError('Choose a valid calendar date.')
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.preferredTime)) {
    throw new FirebaseServiceError('Choose a valid preferred time.')
  }
  if (draft.instructions.trim().length > 500) {
    throw new FirebaseServiceError('Special instructions must be 500 characters or fewer.')
  }
  if (draft.addressLine.trim().length < 5 || draft.addressLine.trim().length > 200) {
    throw new FirebaseServiceError('Enter your complete home-visit address (5–200 characters).')
  }
  if (draft.locality.trim().length < 2 || draft.locality.trim().length > 100
    || draft.city.trim().length < 2 || draft.city.trim().length > 100) {
    throw new FirebaseServiceError('Enter a valid locality and city for your home-visit address.')
  }
  if (!/^\d{6}$/.test(draft.pincode.trim())) {
    throw new FirebaseServiceError('Enter a valid 6-digit pincode.')
  }
  if (draft.landmark.trim().length > 100) {
    throw new FirebaseServiceError('Landmark must be 100 characters or fewer.')
  }
  if (draft.referenceImage && !acceptedImageTypes.includes(draft.referenceImage.type)) {
    throw new FirebaseServiceError('Choose a JPEG, PNG or WebP reference image.')
  }
  if (draft.referenceImage && draft.referenceImage.size > maxReferenceImageBytes) {
    throw new FirebaseServiceError('Choose a reference image smaller than 5 MB.')
  }
}

export async function submitBookingRequest(input: BookingRequestInput): Promise<BookingSubmissionResult> {
  validateBookingRequest(input)
  if (!firestoreDb) {
    throw new FirebaseServiceError('Firebase Firestore is not configured.')
  }

  const { customerId, services, draft } = input
  const { bookingId, requestToken } = input.attempt
  const imagePath = draft.referenceImage
    ? `booking-references/${customerId}/${bookingId}/reference`
    : null
  let uploadedImage: ReturnType<typeof ref> | null = null

  if (draft.referenceImage) {
    if (!firebaseStorage || !imagePath) {
      throw new FirebaseServiceError('Firebase Storage is not configured for reference images.')
    }

    uploadedImage = ref(firebaseStorage, imagePath)
    try {
      try {
        const existingMetadata = await getMetadata(uploadedImage)
        if (existingMetadata.contentType !== draft.referenceImage.type
          || Number(existingMetadata.size) !== draft.referenceImage.size) {
          throw new FirebaseServiceError('A different reference image is already attached to this request. Start a new booking request to change it.')
        }
      } catch (metadataError) {
        if (!(metadataError instanceof Error && 'code' in metadataError
          && metadataError.code === 'storage/object-not-found')) {
          throw metadataError
        }
        await uploadBytes(uploadedImage, draft.referenceImage, {
          contentType: draft.referenceImage.type,
        })
      }
    } catch (error) {
      throw toFirebaseServiceError(error, 'Unable to upload the reference image. Your booking request was not submitted.')
    }
  }

  try {
    const result = await createBookingRequest({
      bookingId,
      requestToken,
      serviceIds: services.map((service) => service.id),
      paymentMethod: draft.paymentMethod,
      customerName: draft.customerName.trim(),
      customerPhone: draft.phone.trim(),
      appointmentDate: draft.appointmentDate,
      preferredTime: draft.preferredTime,
      homeVisitAddress: {
        addressLine: draft.addressLine.trim(),
        locality: draft.locality.trim(),
        city: draft.city.trim(),
        pincode: draft.pincode.trim(),
        landmark: draft.landmark.trim() || null,
      },
      specialInstructions: draft.instructions.trim(),
      referenceImagePath: imagePath,
    })
    return {
      bookingId: result.bookingId,
      priceSnapshot: result.priceSnapshot,
      areaReviewRequired: result.areaReviewRequired,
      scheduleReviewRequired: result.scheduleReviewRequired,
    }
  } catch (error) {
    const bookingError = toFirebaseServiceError(error, 'Unable to save your booking request.')
    const code = bookingError.code ?? ''
    const definiteServerRejection = [
      'already-exists',
      'failed-precondition',
      'invalid-argument',
      'not-found',
      'permission-denied',
      'unauthenticated',
    ].includes(code)
    if (uploadedImage && definiteServerRejection) {
      try {
        await deleteObject(uploadedImage)
      } catch {
        throw new FirebaseServiceError(
          `${bookingError.message} The uploaded reference image could not be removed; please contact Quietly Creation before retrying.`,
          bookingError.code,
        )
      }
    }
    throw bookingError
  }
}
