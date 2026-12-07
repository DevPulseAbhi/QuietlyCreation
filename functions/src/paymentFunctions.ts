import { FieldValue, Timestamp, type DocumentData } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './firebaseAdmin'

type Data = DocumentData

function asData(value: unknown): Data {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpsError('invalid-argument', 'Payment data must be an object.')
  }
  return value as Data
}

function requireAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in to record an offline payment.')
  }
  if (request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'An administrator account is required for this action.')
  }
  return request.auth.uid
}

function requiredBookingId(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{20}$/.test(value)) {
    throw new HttpsError('invalid-argument', 'A valid booking reference is required.')
  }
  return value
}

function paymentPrice(value: unknown) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpsError('failed-precondition', 'The booking has no recorded service price.')
  }
  const price = value as Data
  if (typeof price.amount !== 'number' || !Number.isFinite(price.amount) || price.amount <= 0
    || price.currency !== 'INR') {
    throw new HttpsError('failed-precondition', 'The booking does not have a valid INR price snapshot.')
  }
  return { amount: price.amount, currency: 'INR' as const }
}

export const recordOfflinePayment = onCall({ region: 'asia-south1' }, async (request) => {
  const adminUid = requireAdmin(request)
  const data = asData(request.data)
  const bookingId = requiredBookingId(data.bookingId)
  const action = data.action
  if (action !== 'record_payment' && action !== 'record_refund') {
    throw new HttpsError('invalid-argument', 'Choose a supported offline payment action.')
  }

  const bookingRef = db.collection('bookings').doc(bookingId)
  try {
    if (action === 'record_payment') {
      if (Object.keys(data).some((key) => !['bookingId', 'action', 'amount', 'method', 'reference'].includes(key))) {
        throw new HttpsError('invalid-argument', 'Payment data contains unsupported fields.')
      }
      if (typeof data.amount !== 'number' || !Number.isFinite(data.amount) || data.amount <= 0) {
        throw new HttpsError('invalid-argument', 'Enter a payment amount greater than zero.')
      }
      if (data.method !== 'UPI' && data.method !== 'Cash') {
        throw new HttpsError('invalid-argument', 'Choose UPI or Cash as the payment method.')
      }
      const reference = data.reference === undefined
        ? null
        : typeof data.reference === 'string' && data.reference.trim().length <= 120
          ? data.reference.trim() || null
          : (() => { throw new HttpsError('invalid-argument', 'Payment reference must be 120 characters or fewer.') })()
      const paymentRef = db.collection('payments').doc()

      await db.runTransaction(async (transaction) => {
        const bookingSnapshot = await transaction.get(bookingRef)
        if (!bookingSnapshot.exists) {
          throw new HttpsError('not-found', 'This booking could not be found.')
        }
        const booking = bookingSnapshot.data()
        if (!booking) {
          throw new HttpsError('failed-precondition', 'This booking could not be read.')
        }
        if (!['confirmed', 'in_progress', 'completed'].includes(booking.status)) {
          throw new HttpsError('failed-precondition', 'Payment can only be recorded for an accepted home visit.')
        }
        if (booking.paymentStatus === 'paid' || booking.paymentStatus === 'refunded') {
          throw new HttpsError('failed-precondition', 'This booking already has a payment record.')
        }
        const price = paymentPrice(booking.servicePriceSnapshot)
        if (data.amount !== price.amount) {
          throw new HttpsError('failed-precondition', 'The recorded amount must match the booking’s authoritative service price.')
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
          recordedBy: adminUid,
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
          paymentRecordedBy: adminUid,
          updatedAt: FieldValue.serverTimestamp(),
        })
      })
      return { bookingId, paymentId: paymentRef.id, status: 'paid' }
    }

    if (Object.keys(data).some((key) => !['bookingId', 'action'].includes(key))) {
      throw new HttpsError('invalid-argument', 'Refund data contains unsupported fields.')
    }
    await db.runTransaction(async (transaction) => {
      const bookingSnapshot = await transaction.get(bookingRef)
      if (!bookingSnapshot.exists) {
        throw new HttpsError('not-found', 'This booking could not be found.')
      }
      const booking = bookingSnapshot.data()
      if (!booking) {
        throw new HttpsError('failed-precondition', 'This booking could not be read.')
      }
      if (booking.paymentStatus !== 'paid' || typeof booking.paymentRecordId !== 'string') {
        throw new HttpsError('failed-precondition', 'Only a recorded payment can be marked refunded.')
      }
      const paymentRef = db.collection('payments').doc(booking.paymentRecordId)
      const paymentSnapshot = await transaction.get(paymentRef)
      const payment = paymentSnapshot.data()
      if (!paymentSnapshot.exists || !payment || payment.bookingId !== bookingId
        || payment.status !== 'paid') {
        throw new HttpsError('failed-precondition', 'The saved payment record is unavailable or already refunded.')
      }
      const now = Timestamp.now()
      transaction.update(paymentRef, {
        status: 'refunded',
        refundedAt: now,
        refundedBy: adminUid,
        updatedAt: FieldValue.serverTimestamp(),
      })
      transaction.update(bookingRef, {
        paymentStatus: 'refunded',
        paymentRecordedAt: now,
        paymentRecordedBy: adminUid,
        updatedAt: FieldValue.serverTimestamp(),
      })
    })
    return { bookingId, status: 'refunded' }
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error
    }
    throw new HttpsError('internal', error instanceof Error ? error.message : 'Unable to update the offline payment record.')
  }
})
