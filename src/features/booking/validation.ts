import type { BookingDraft, BookingErrors, BookingStep } from './types'
import type { ServiceCatalogItem } from '../services/types'

export function getLocalDateString(date = new Date()) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 10)
}

export function validateBookingStep(
  step: BookingStep,
  draft: BookingDraft,
  services: ServiceCatalogItem[],
  today: string,
): BookingErrors {
  const errors: BookingErrors = {}

  if (step === 0 && (!draft.serviceIds.length || draft.serviceIds.some((id) => !services.some((service) => service.id === id)))) {
    errors.serviceId = 'Choose at least one service from the available menu to continue.'
  }

  if (step === 1) {
    if (!draft.appointmentDate) {
      errors.appointmentDate = 'Choose a preferred date.'
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.appointmentDate)
      || Number.isNaN(Date.parse(`${draft.appointmentDate}T00:00:00.000Z`))
      || new Date(`${draft.appointmentDate}T00:00:00.000Z`).toISOString().slice(0, 10) !== draft.appointmentDate) {
      errors.appointmentDate = 'Choose a valid calendar date.'
    } else if (draft.appointmentDate < today) {
      errors.appointmentDate = 'Past dates cannot be selected.'
    }
  }

  if (step === 2 && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.preferredTime)) {
    errors.preferredTime = 'Choose a valid preferred time. This is not a confirmed slot.'
  }

  if (step === 3) {
    if (draft.customerName.trim().length < 2) {
      errors.customerName = 'Enter your name (at least 2 characters).'
    }

    const phoneDigits = draft.phone.replace(/\D/g, '')
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      errors.phone = 'Enter a phone number containing 7 to 15 digits.'
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      errors.email = 'Enter a valid email address.'
    }

    if (draft.addressLine.trim().length < 5 || draft.addressLine.trim().length > 200) {
      errors.addressLine = 'Enter your house, street or complete home-visit address (5–200 characters).'
    }

    if (draft.locality.trim().length < 2 || draft.locality.trim().length > 100) {
      errors.locality = 'Enter your locality (2–100 characters).'
    }

    if (draft.city.trim().length < 2 || draft.city.trim().length > 100) {
      errors.city = 'Enter your city (2–100 characters).'
    }

    if (!/^\d{6}$/.test(draft.pincode.trim())) {
      errors.pincode = 'Enter a valid 6-digit pincode.'
    }

    if (draft.landmark.trim().length > 100) {
      errors.landmark = 'Landmark must be 100 characters or fewer.'
    }
  }

  return errors
}
