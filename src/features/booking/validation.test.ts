import { describe, expect, it } from 'vitest'
import { bookingServices } from '../../data/services'
import { createEmptyBookingDraft } from './types'
import { validateBookingStep } from './validation'

describe('booking service selection', () => {
  it('accepts each service from the customer catalog', () => {
    for (const service of bookingServices) {
      expect(validateBookingStep(
        0,
        createEmptyBookingDraft(service.id),
        bookingServices,
        '2026-01-01',
      )).toEqual({})
    }
  })

  it('rejects service IDs that are not in the customer catalog', () => {
    const errors = validateBookingStep(
      0,
      createEmptyBookingDraft('unknown-service'),
      bookingServices,
      '2026-01-01',
    )

    expect(errors.serviceId).toBe('Choose at least one service from the available menu to continue.')
  })
})

describe('home-visit address validation', () => {
  it('requires a complete address, locality, city, and six-digit pincode', () => {
    const errors = validateBookingStep(
      3,
      {
        ...createEmptyBookingDraft(bookingServices[0].id),
        customerName: 'Customer',
        phone: '8194018002',
        email: 'customer@example.com',
      },
      bookingServices,
      '2026-01-01',
    )

    expect(errors.addressLine).toBeDefined()
    expect(errors.locality).toBeDefined()
    expect(errors.city).toBeDefined()
    expect(errors.pincode).toBeDefined()
  })

  it('accepts a complete home-visit address and optional landmark', () => {
    const errors = validateBookingStep(
      3,
      {
        ...createEmptyBookingDraft(bookingServices[0].id),
        customerName: 'Customer',
        phone: '8194018002',
        email: 'customer@example.com',
        addressLine: 'House 15, Main Road',
        locality: 'More Khurd',
        city: 'Meerut',
        pincode: '250404',
        landmark: 'Near the community centre',
      },
      bookingServices,
      '2026-01-01',
    )

    expect(errors).toEqual({})
  })
})

describe('preferred date and time validation', () => {
  it('rejects impossible calendar dates and invalid 24-hour times', () => {
    const draft = createEmptyBookingDraft(bookingServices[0].id)
    draft.appointmentDate = '2030-02-30'
    draft.preferredTime = '25:90'
    expect(validateBookingStep(1, draft, bookingServices, '2030-01-01').appointmentDate).toBeDefined()
    expect(validateBookingStep(2, draft, bookingServices, '2030-01-01').preferredTime).toBeDefined()
  })
})
