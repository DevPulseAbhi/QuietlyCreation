import { firebaseAuth } from '../../lib/firebase'
import {
  FirebaseServiceError,
  getFirebaseErrorCode,
  toFirebaseServiceError,
} from '../../lib/firebaseErrors'
import type { BookingPaymentMethod } from './types'

export type BookingAction = 'confirm' | 'reject' | 'cancel' | 'in_progress' | 'complete'

export type BookingActionDetails = {
  reason?: string
  confirmedDate?: string
  confirmedTime?: string
  manualAreaReviewed?: boolean
  manualScheduleReviewed?: boolean
}

export type OfflinePaymentInput =
  | { bookingId: string; action: 'record_payment'; amount: number; method: 'UPI' | 'Cash'; reference?: string }
  | { bookingId: string; action: 'record_refund' }

type ApiErrorBody = {
  error?: {
    code?: unknown
    message?: unknown
  }
}

async function postBookingApi<Request, Response>(path: string, input: Request): Promise<Response> {
  const user = firebaseAuth?.currentUser
  if (!user) {
    throw new FirebaseServiceError('Sign in before using the booking service.', 'unauthenticated')
  }

  try {
    const token = await user.getIdToken()
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'omit',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    })
    const result: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const error = result && typeof result === 'object'
        ? (result as ApiErrorBody).error
        : undefined
      const code = typeof error?.code === 'string' ? error.code : 'api-error'
      const message = typeof error?.message === 'string'
        ? error.message
        : 'The booking service could not complete this request.'
      throw new FirebaseServiceError(message, code)
    }
    if (!result || typeof result !== 'object') {
      throw new FirebaseServiceError('The booking service returned an invalid response.', 'invalid-response')
    }
    return result as Response
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to reach the booking service.')
  }
}

export async function callBookingAction(
  bookingId: string,
  action: BookingAction,
  details: BookingActionDetails = {},
) {
  return postBookingApi<
    { bookingId: string; action: BookingAction } & BookingActionDetails,
    { bookingId: string; status: string }
  >('/api/bookings/status', { bookingId, action, ...details })
}

export async function recordOfflinePayment(input: OfflinePaymentInput) {
  return postBookingApi<
    OfflinePaymentInput,
    { bookingId: string; paymentId?: string; status: string }
  >('/api/bookings/payment', input)
}

export type CreateBookingRequest = {
  bookingId: string
  requestToken: string
  serviceIds?: string[]
  serviceId?: string
  paymentMethod: BookingPaymentMethod
  customerName: string
  customerPhone: string
  appointmentDate: string
  preferredTime: string
  homeVisitAddress: {
    addressLine: string
    locality: string
    city: string
    pincode: string
    landmark: string | null
  }
  specialInstructions: string
  referenceImagePath: string | null
}

export type CreateBookingResponse = {
  bookingId: string
  priceSnapshot: { amount: number; currency: 'INR' }
  durationMinutesSnapshot?: number | null
  areaReviewRequired: boolean
  scheduleReviewRequired: boolean
  idempotent: boolean
}

export async function createBookingRequest(input: CreateBookingRequest) {
  try {
    return await postBookingApi<CreateBookingRequest, CreateBookingResponse>('/api/bookings/create', input)
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[firebase] createBookingRequest failed', {
        code: getFirebaseErrorCode(error) ?? 'unknown',
        message: error instanceof Error ? error.message : String(error),
      })
    }
    throw toFirebaseServiceError(error, 'Unable to submit your booking request.')
  }
}
