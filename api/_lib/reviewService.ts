import type { DecodedIdToken } from 'firebase-admin/auth'
import type { Firestore } from 'firebase-admin/firestore'
import { FieldValue } from 'firebase-admin/firestore'
import { randomUUID } from 'node:crypto'
import { ApiError } from './apiError.js'

type ReviewSubmission = { bookingId?: unknown; rating?: unknown; title?: unknown; text?: unknown; imagePaths?: unknown }

export async function submitBookingReview(db: Firestore, user: DecodedIdToken, body: unknown) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, 'invalid-argument', 'Review details are invalid.')
  }
  const data = body as ReviewSubmission
  const allowedKeys = ['bookingId', 'rating', 'title', 'text', 'imagePaths']
  if (Object.keys(data).some((key) => !allowedKeys.includes(key))) {
    throw new ApiError(400, 'invalid-argument', 'Review details contain unsupported fields.')
  }
  const bookingId = typeof data.bookingId === 'string' ? data.bookingId.trim() : ''
  if (!/^[A-Za-z0-9_-]{10,150}$/.test(bookingId)) {
    throw new ApiError(400, 'invalid-argument', 'A valid booking reference is required.')
  }
  if (!Number.isInteger(data.rating) || typeof data.rating !== 'number' || data.rating < 1 || data.rating > 5) {
    throw new ApiError(400, 'invalid-argument', 'Choose a rating from 1 to 5 stars.')
  }
  const title = data.title === undefined ? '' : data.title
  const text = data.text
  if (typeof title !== 'string' || title.trim().length > 120
    || typeof text !== 'string' || text.trim().length < 3 || text.trim().length > 3000) {
    throw new ApiError(400, 'invalid-argument', 'Add feedback of 3 to 3,000 characters and an optional title of up to 120 characters.')
  }
  const imagePaths = data.imagePaths === undefined ? [] : data.imagePaths
  if (!Array.isArray(imagePaths) || imagePaths.length > 3 || imagePaths.some((path, index) =>
    typeof path !== 'string'
      || !path.startsWith(`customer-reviews/${user.uid}/${bookingId}/`)
      || !new RegExp(`^customer-reviews/${user.uid}/${bookingId}/${index}-[A-Za-z0-9_-]+\\.(jpg|jpeg|png|webp)$`, 'i').test(path),
  )) {
    throw new ApiError(400, 'invalid-argument', 'Review image references are invalid.')
  }

  const bookingRef = db.collection('bookings').doc(bookingId)
  const reviewRef = db.collection('reviews').doc(bookingId)
  await db.runTransaction(async (transaction) => {
    const booking = await transaction.get(bookingRef)
    const existingReview = await transaction.get(reviewRef)
    if (!booking.exists || booking.get('customerId') !== user.uid) {
      throw new ApiError(404, 'not-found', 'This booking was not found in your account.')
    }
    if (booking.get('status') !== 'completed') {
      throw new ApiError(412, 'failed-precondition', 'A review can only be submitted for a completed booking.')
    }
    if (existingReview.exists) {
      throw new ApiError(409, 'already-exists', 'A review has already been submitted for this booking.')
    }
    transaction.create(reviewRef, {
      bookingId,
      publicId: randomUUID(),
      customerId: user.uid,
      serviceId: typeof booking.get('serviceId') === 'string' ? booking.get('serviceId') : null,
      serviceName: typeof booking.get('serviceName') === 'string' ? booking.get('serviceName') : 'Service',
      authorName: typeof booking.get('customerName') === 'string' ? booking.get('customerName') : 'Customer',
      rating: data.rating,
      title: title.trim(),
      text: text.trim(),
      imagePaths,
      status: 'pending',
      verifiedBooking: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
  })
  return { bookingId, status: 'pending' as const }
}
