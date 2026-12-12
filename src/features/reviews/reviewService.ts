import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where, type Timestamp } from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { firebaseAuth, firestoreDb, firebaseStorage } from '../../lib/firebase'
import { FirebaseServiceError } from '../../lib/firebaseErrors'

export type CustomerReview = {
  id: string
  bookingId: string
  customerId: string
  serviceId: string | null
  serviceName: string
  authorName: string
  rating: number
  title: string
  text: string
  imagePaths: string[]
  status: 'pending' | 'approved' | 'rejected' | 'deleted'
  createdAt: string | null
}

export type PublishedReview = {
  id: string
  serviceName: string
  rating: number
  title: string
  text: string
  verifiedBooking: boolean
  createdAt: string | null
}

export async function listPublishedReviews(): Promise<PublishedReview[]> {
  const response = await fetch('/api/reviews/list', { method: 'GET', credentials: 'omit' })
  const result = await response.json().catch(() => null) as { reviews?: unknown; error?: { message?: string } } | null
  if (!response.ok) throw new FirebaseServiceError(result?.error?.message ?? 'Approved reviews are temporarily unavailable.')
  if (!Array.isArray(result?.reviews)) throw new FirebaseServiceError('The approved review list was invalid.')
  return result.reviews.filter((review): review is PublishedReview =>
    typeof review === 'object' && review !== null
      && typeof (review as PublishedReview).id === 'string'
      && typeof (review as PublishedReview).serviceName === 'string'
      && typeof (review as PublishedReview).rating === 'number'
      && typeof (review as PublishedReview).text === 'string'
      && typeof (review as PublishedReview).verifiedBooking === 'boolean',
  )
}

function parseReview(id: string, data: Record<string, unknown>): CustomerReview {
  const timestamp = data.createdAt as Timestamp | undefined
  return {
    id,
    bookingId: typeof data.bookingId === 'string' ? data.bookingId : id,
    customerId: typeof data.customerId === 'string' ? data.customerId : '',
    serviceId: typeof data.serviceId === 'string' ? data.serviceId : null,
    serviceName: typeof data.serviceName === 'string' ? data.serviceName : 'Service',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Customer',
    rating: typeof data.rating === 'number' ? data.rating : 0,
    title: typeof data.title === 'string' ? data.title : '',
    text: typeof data.text === 'string' ? data.text : '',
    imagePaths: Array.isArray(data.imagePaths) ? data.imagePaths.filter((path): path is string => typeof path === 'string') : [],
    status: data.status === 'approved' || data.status === 'rejected' || data.status === 'deleted' ? data.status : 'pending',
    createdAt: timestamp && typeof timestamp.toDate === 'function' ? timestamp.toDate().toISOString() : null,
  }
}

export function subscribeCustomerReviews(customerId: string, onData: (reviews: CustomerReview[]) => void, onError: (error: Error) => void) {
  if (!firestoreDb) throw new FirebaseServiceError('Firebase is not configured.')
  return onSnapshot(query(collection(firestoreDb, 'reviews'), where('customerId', '==', customerId)), (snapshot) => {
    onData(snapshot.docs.map((review) => parseReview(review.id, review.data())))
  }, onError)
}

export async function submitCustomerReview(input: {
  bookingId: string
  rating: number
  title: string
  text: string
  files: File[]
}) {
  const user = firebaseAuth?.currentUser
  const storage = firebaseStorage
  if (!user || (input.files.length > 0 && !storage)) throw new FirebaseServiceError('Sign in before submitting a review.')
  if (input.files.length > 3 || input.files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
    throw new FirebaseServiceError('Choose up to three JPEG, PNG or WebP images, each no larger than 5 MB.')
  }

  const uploadedPaths: string[] = []
  try {
    for (const [index, file] of input.files.entries()) {
      const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `customer-reviews/${user.uid}/${input.bookingId}/${index}-${crypto.randomUUID().replace(/-/g, '')}.${extension}`
      await uploadBytes(ref(storage!, path), file, { contentType: file.type })
      uploadedPaths.push(path)
    }

    const token = await user.getIdToken()
    const response = await fetch('/api/reviews/submit', {
      method: 'POST',
      credentials: 'omit',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId: input.bookingId, rating: input.rating, title: input.title, text: input.text, imagePaths: uploadedPaths }),
    })
    const result = await response.json().catch(() => null) as { error?: { message?: string } } | null
    if (!response.ok) throw new FirebaseServiceError(result?.error?.message ?? 'Unable to submit your review.')
    return result
  } catch (error) {
    if (storage) await Promise.all(uploadedPaths.map((path) => deleteObject(ref(storage, path)).catch(() => undefined)))
    throw error instanceof Error ? error : new FirebaseServiceError('Unable to submit your review.')
  }
}

export function subscribeAdminReviews(onData: (reviews: CustomerReview[]) => void, onError: (error: Error) => void) {
  if (!firestoreDb) throw new FirebaseServiceError('Firebase is not configured.')
  return onSnapshot(query(collection(firestoreDb, 'reviews')), (snapshot) => {
    onData(snapshot.docs.map((review) => parseReview(review.id, review.data())).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')))
  }, onError)
}

export async function setReviewModerationStatus(reviewId: string, status: 'approved' | 'rejected') {
  if (!firestoreDb) throw new FirebaseServiceError('Firebase is not configured.')
  await updateDoc(doc(firestoreDb, 'reviews', reviewId), { status, updatedAt: new Date() })
}

export async function deleteCustomerReview(reviewId: string, imagePaths: string[]) {
  if (!firestoreDb) throw new FirebaseServiceError('Firebase is not configured.')
  // Keep the booking-keyed tombstone so a deleted review cannot be resubmitted.
  await updateDoc(doc(firestoreDb, 'reviews', reviewId), {
    status: 'deleted', title: '', text: '', imagePaths: [], updatedAt: serverTimestamp(),
  })
  const storage = firebaseStorage
  if (storage) await Promise.all(imagePaths.map((path) => deleteObject(ref(storage, path)).catch(() => undefined)))
}

export async function getReviewImageUrl(path: string) {
  if (!firebaseStorage) throw new FirebaseServiceError('Firebase Storage is not configured.')
  return getDownloadURL(ref(firebaseStorage, path))
}
