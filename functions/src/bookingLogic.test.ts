import { describe, expect, it } from 'vitest'
import {
  addressMatchesServiceArea,
  assertBookingTransition,
  isValidDateKey,
  isWithinConfiguredHours,
  makeReservation,
  reservationsConflict,
} from './bookingLogic'

describe('home-visit booking validation', () => {
  it('validates calendar dates instead of only their shape', () => {
    expect(isValidDateKey('2027-02-28')).toBe(true)
    expect(isValidDateKey('2027-02-30')).toBe(false)
  })

  it('matches configured service areas by locality, city, and pincode', () => {
    const address = {
      addressLine: 'House 15, Main Road',
      locality: 'More Khurd',
      city: 'Meerut',
      pincode: '250404',
      landmark: null,
    }

    expect(addressMatchesServiceArea(address, [
      { locality: 'more khurd', city: 'meerut', pincodes: ['250404'] },
    ])).toBe(true)
    expect(addressMatchesServiceArea(address, [])).toBe(false)
  })

  it('checks configured hours and unavailable dates without claiming availability', () => {
    const hours = { monday: '09:00-17:00' }
    expect(isWithinConfiguredHours('2027-01-04', '10:00', hours, [])).toBe(true)
    expect(isWithinConfiguredHours('2027-01-04', '16:30', hours, [], 60)).toBe(false)
    expect(isWithinConfiguredHours('2027-01-04', '16:00', hours, [], 60)).toBe(true)
    expect(isWithinConfiguredHours('2027-01-04', '17:00', hours, [])).toBe(false)
    expect(isWithinConfiguredHours('2027-01-04', '10:00', hours, ['2027-01-04'])).toBe(false)
  })
})

describe('confirmation conflict prevention', () => {
  it('enforces a 180-minute appointment buffer between appointments', () => {
    const first = makeReservation('first', '10:00', 60)
    expect(reservationsConflict(first, makeReservation('overlap', '10:30', 30))).toBe(true)
    expect(reservationsConflict(first, makeReservation('too-soon', '13:59', 30))).toBe(true)
    expect(reservationsConflict(first, makeReservation('buffered', '14:00', 30))).toBe(false)
  })

  it('supports a larger admin-configured buffer and blocked time preferences', () => {
    expect(reservationsConflict(makeReservation('a', '10:00', 60), makeReservation('b', '13:00', 60), 0, 0, 240)).toBe(true)
    expect(isWithinConfiguredHours('2027-01-04', '12:00', { monday: '09:00-18:00' }, [], 60, ['12:00'])).toBe(false)
  })

  it('applies the home-visit buffer across midnight', () => {
    const lateVisit = makeReservation('late', '22:00', 60)
    expect(reservationsConflict(lateVisit, makeReservation('early', '01:59', 30), 0, 1)).toBe(true)
    expect(reservationsConflict(lateVisit, makeReservation('buffered', '02:00', 30), 0, 1)).toBe(false)
  })

  it('honors a larger configured buffer and preserves its nonconflicting boundary', () => {
    const first = makeReservation('first-long-gap', '10:00', 60)
    expect(reservationsConflict(first, makeReservation('inside', '13:59', 30), 0, 0, 180)).toBe(true)
    expect(reservationsConflict(first, makeReservation('boundary', '14:00', 30), 0, 0, 180)).toBe(false)
  })

  it('reserves the whole day when no service duration is configured', () => {
    const unspecified = makeReservation('first', '10:00', null)
    expect(unspecified.exclusiveDay).toBe(true)
    expect(reservationsConflict(unspecified, makeReservation('second', '15:00', 30))).toBe(true)
  })

  it('enforces only the requested status lifecycle', () => {
    expect(assertBookingTransition('pending', 'confirm')).toBe('confirmed')
    expect(assertBookingTransition('confirmed', 'in_progress')).toBe('in_progress')
    expect(assertBookingTransition('in_progress', 'complete')).toBe('completed')
    expect(() => assertBookingTransition('pending', 'complete')).toThrow()
  })
})
