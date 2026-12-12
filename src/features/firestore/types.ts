import type { Timestamp } from 'firebase/firestore'
import type { ServiceCatalogItem, ServicePrice } from '../services/types'
import type {
  CustomerBookingPaymentMethod,
  CustomerBookingPaymentStatus,
  CustomerBookingStatus,
  CustomerProfile,
} from '../customer/types'
import type { HomeVisitAddress, HomeVisitServiceArea } from '../booking/types'

export type FirestoreTimestamp = Timestamp

export type UserDocument = Omit<CustomerProfile, 'createdAt' | 'updatedAt'> & {
  createdAt: FirestoreTimestamp
  updatedAt: FirestoreTimestamp
}

export type ServiceDocument = {
  categoryId: string
  categoryName: string
  name: string
  description: string
  durationMinutes: number | null
  price: ServicePrice | null
  coverImageURL: string | null
  isPublished: boolean
  sortOrder: number
  createdAt: FirestoreTimestamp
  updatedAt: FirestoreTimestamp
}

export type BookingCancellationRequest = {
  reason: string
  status: 'requested'
  requestedAt: FirestoreTimestamp
}

export type BookingStatusHistoryEntry = {
  status: CustomerBookingStatus
  changedAt: Timestamp
  changedBy: string
  actorRole: 'customer' | 'admin'
  reason: string | null
}

export type BookingPaymentStatus = CustomerBookingPaymentStatus
export type BookingPaymentMethod = CustomerBookingPaymentMethod

export type BookingServiceSnapshot = {
  serviceId: string
  serviceName: string
  servicePriceSnapshot: ServicePrice
  durationMinutesSnapshot: number | null
}

export type BookingDocument = {
  customerId: string
  customerName: string
  customerEmail: string
  customerPhone: string
  serviceId: string
  serviceName: string
  serviceIds?: string[]
  servicesSnapshot?: BookingServiceSnapshot[]
  appointmentDate: string
  preferredTime: string
  homeVisitAddress?: HomeVisitAddress
  servicePriceSnapshot?: ServicePrice | null
  durationMinutesSnapshot?: number | null
  confirmedDate?: string | null
  confirmedTime?: string | null
  confirmedEndTime?: string | null
  areaReviewRequired?: boolean
  scheduleReviewRequired?: boolean
  areaReviewReviewedBy?: string | null
  areaReviewReviewedAt?: Timestamp | null
  scheduleReviewReviewedBy?: string | null
  scheduleReviewReviewedAt?: Timestamp | null
  rejectionReason?: string | null
  cancellationReason?: string | null
  specialInstructions: string
  referenceImagePath: string | null
  status: CustomerBookingStatus
  statusHistory?: BookingStatusHistoryEntry[]
  paymentStatus?: BookingPaymentStatus
  paymentAmount?: number | null
  paymentMethod?: BookingPaymentMethod | null
  paymentReference?: string | null
  paymentRecordId?: string | null
  paymentRecordedAt?: Timestamp | null
  paymentRecordedBy?: string | null
  cancellationRequest?: BookingCancellationRequest | null
  createdAt: FirestoreTimestamp
  updatedAt: FirestoreTimestamp
}

export type ReviewDocument = {
  bookingId: string
  customerId: string
  serviceId: string | null
  serviceName: string
  authorName: string
  rating: number
  title: string
  text: string
  imagePaths: string[]
  status: 'pending' | 'approved' | 'rejected'
  verifiedBooking: boolean
  createdAt: FirestoreTimestamp
}

export type GalleryDocument = {
  title: string
  description: string
  altText: string
  imageURL: string
  storagePath?: string
  categoryId: string
  status: 'draft' | 'approved' | 'rejected'
  isFeatured: boolean
  sortOrder: number
  createdAt: FirestoreTimestamp
  updatedAt?: FirestoreTimestamp
}

export type PublicSettingsDocument = {
  isPublished: boolean
  displayName: string
  phone: string
  email: string
  businessHours: Record<string, string>
  availableTimes: string[]
  unavailableDates: string[]
  serviceAreas: HomeVisitServiceArea[]
  isBookingOpen: boolean
  updatedAt: FirestoreTimestamp
}

export type PublishedService = ServiceCatalogItem & {
  coverImageURL: string | null
  isPublished: true
  sortOrder: number
}

export type ApprovedReview = Omit<ReviewDocument, 'createdAt' | 'status' | 'bookingId' | 'customerId' | 'serviceId' | 'imagePaths'> & {
  id: string
  createdAt: string | null
}

export type ApprovedGalleryItem = Omit<GalleryDocument, 'createdAt' | 'status'> & {
  id: string
  createdAt: string | null
}
