export const bookingSteps = [
  'Service',
  'Date',
  'Preferred time',
  'Your details',
  'Extras',
  'Review',
] as const

export type BookingStep = 0 | 1 | 2 | 3 | 4 | 5
export type BookingPaymentMethod = 'pay_after_service'

export type BookingDraft = {
  serviceId: string
  serviceIds: string[]
  paymentMethod: BookingPaymentMethod
  appointmentDate: string
  preferredTime: string
  customerName: string
  phone: string
  email: string
  addressLine: string
  locality: string
  city: string
  pincode: string
  landmark: string
  referenceImage: File | null
  instructions: string
}

export type HomeVisitAddress = {
  addressLine: string
  locality: string
  city: string
  pincode: string
  landmark: string | null
}

export type HomeVisitServiceArea = {
  locality: string
  city: string
  pincodes: string[]
}

export type ScheduleSettings = {
  unavailableDates: string[]
  unavailableTimes: string[]
  travelBufferMinutes: number
}

export type BookingField = keyof BookingDraft
export type BookingErrors = Partial<Record<BookingField, string>>

export function createEmptyBookingDraft(serviceId = ''): BookingDraft {
  return {
    serviceId,
    serviceIds: serviceId ? [serviceId] : [],
    paymentMethod: 'pay_after_service',
    appointmentDate: '',
    preferredTime: '',
    customerName: '',
    phone: '',
    email: '',
    addressLine: '',
    locality: '',
    city: '',
    pincode: '',
    landmark: '',
    referenceImage: null,
    instructions: '',
  }
}
