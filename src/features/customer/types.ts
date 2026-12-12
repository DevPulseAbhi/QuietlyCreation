import type { HomeVisitAddress } from '../booking/types'

export type CustomerProfile = {
  uid: string
  fullName: string | null
  email: string
  phoneNumber: string | null
  photoURL: string | null
  role: 'customer' | 'admin'
  createdAt: string | null
  updatedAt: string | null
}

export type CustomerBookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'rejected'
export type CustomerBookingPaymentStatus = 'unpaid' | 'paid' | 'refunded'
export type CustomerBookingPaymentMethod = 'pay_after_service' | 'UPI' | 'Cash'
export type CustomerBookingStatusHistoryEntry = {
  status: CustomerBookingStatus
  changedAt: string | null
  changedBy: string
  actorRole: 'customer' | 'admin'
  reason: string | null
}

export type CustomerBooking = {
  id: string
  serviceName: string
  serviceId?: string | null
  services?: { id: string; name: string; priceAmount: number; priceCurrency: string; durationMinutes: number | null }[]
  appointmentDate: string
  preferredDate: string
  preferredTime: string
  confirmedDate: string | null
  confirmedTime: string | null
  confirmedEndTime: string | null
  startTime: string
  endTime: string | null
  status: CustomerBookingStatus
  homeVisitAddress: HomeVisitAddress | null
  priceAmount: number | null
  priceCurrency: string | null
  areaReviewRequired: boolean
  scheduleReviewRequired: boolean
  paymentStatus: CustomerBookingPaymentStatus
  paymentAmount: number | null
  paymentMethod: CustomerBookingPaymentMethod | null
  paymentReference: string | null
  rejectionReason: string | null
  cancellationReason: string | null
  statusHistory: CustomerBookingStatusHistoryEntry[]
}

export type CustomerProfileUpdate = {
  fullName: string
  phoneNumber: string
}

export interface CustomerDataService {
  getProfile(customerId: string): Promise<CustomerProfile | null>
  listBookings(customerId: string): Promise<CustomerBooking[]>
  updateProfile(customerId: string, changes: CustomerProfileUpdate): Promise<CustomerProfile>
  requestCancellation(customerId: string, bookingId: string, reason: string): Promise<void>
}
