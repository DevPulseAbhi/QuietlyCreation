import { describe, expect, it } from 'vitest'
import type { PublicBusinessSettings } from '../features/firestore/firestoreService'
import { canSubmitBookingRequest } from './usePublicSettings'

const publishedSettings: PublicBusinessSettings = {
  displayName: 'Quietly Creation',
  contactPerson: '',
  phone: '',
  email: '',
  whatsapp: '',
  contactAddress: '',
  socialLinks: {},
  businessHours: {},
  availableTimes: [],
  unavailableDates: [],
  unavailableTimes: [],
  travelBufferMinutes: 120,
  serviceAreas: [],
  isBookingOpen: true,
}

describe('booking settings submission gate', () => {
  it('allows requests only when published settings are loaded and explicitly open', () => {
    expect(canSubmitBookingRequest(publishedSettings, false, null)).toBe(true)
    expect(canSubmitBookingRequest(publishedSettings, false, 'permission-denied')).toBe(false)
    expect(canSubmitBookingRequest(publishedSettings, true, null)).toBe(false)
    expect(canSubmitBookingRequest(null, false, null)).toBe(false)
    expect(canSubmitBookingRequest({ ...publishedSettings, isBookingOpen: false }, false, null)).toBe(false)
  })
})
