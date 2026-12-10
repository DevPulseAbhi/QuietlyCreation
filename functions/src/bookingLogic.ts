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

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rejected'

export type BookingAction = 'confirm' | 'reject' | 'cancel' | 'in_progress' | 'complete'

export type BookingReservation = {
  bookingId: string
  startMinute: number
  endMinute: number
  exclusiveDay: boolean
}

export const MINIMUM_HOME_VISIT_BUFFER_MINUTES = 120

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function isValidTimeKey(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function minutesAfterMidnight(value: string) {
  if (!isValidTimeKey(value)) {
    throw new Error('Time must use 24-hour HH:MM format.')
  }
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function indiaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

function parseBusinessHours(value: string | undefined) {
  if (!value || value === 'Closed') {
    return null
  }

  const match = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) {
    return null
  }

  const start = Number(match[1]) * 60 + Number(match[2])
  const end = Number(match[3]) * 60 + Number(match[4])
  return end > start ? { start, end } : null
}

export function isWithinConfiguredHours(
  date: string,
  time: string,
  businessHours: Record<string, string>,
  unavailableDates: string[],
  durationMinutes: number | null = null,
  unavailableTimes: string[] = [],
) {
  if (!isValidDateKey(date) || !isValidTimeKey(time) || unavailableDates.includes(date) || unavailableTimes.includes(time)) {
    return false
  }

  const weekday = weekdays[new Date(`${date}T00:00:00.000Z`).getUTCDay()]
  const range = parseBusinessHours(businessHours[weekday])
  if (!range) {
    return false
  }

  const start = minutesAfterMidnight(time)
  if (start < range.start || start >= range.end) {
    return false
  }
  return durationMinutes === null || start + durationMinutes <= range.end
}

export function addressMatchesServiceArea(
  address: HomeVisitAddress,
  areas: HomeVisitServiceArea[],
) {
  return areas.some((area) =>
    area.locality.trim().toLocaleLowerCase() === address.locality.trim().toLocaleLowerCase()
    && area.city.trim().toLocaleLowerCase() === address.city.trim().toLocaleLowerCase()
    && area.pincodes.includes(address.pincode),
  )
}

export function makeReservation(
  bookingId: string,
  startTime: string,
  durationMinutes: number | null,
): BookingReservation {
  if (durationMinutes === null) {
    return { bookingId, startMinute: 0, endMinute: 1440, exclusiveDay: true }
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) {
    throw new Error('The saved service duration is invalid.')
  }

  const startMinute = minutesAfterMidnight(startTime)
  const endMinute = startMinute + durationMinutes
  if (endMinute > 1440) {
    throw new Error('The confirmed service time would extend past midnight.')
  }

  return { bookingId, startMinute, endMinute, exclusiveDay: false }
}

export function reservationsConflict(
  left: BookingReservation,
  right: BookingReservation,
  leftDayOffset = 0,
  rightDayOffset = 0,
  bufferMinutes = MINIMUM_HOME_VISIT_BUFFER_MINUTES,
) {
  if (left.bookingId === right.bookingId) {
    return false
  }
  if (leftDayOffset === rightDayOffset && (left.exclusiveDay || right.exclusiveDay)) {
    return true
  }
  const leftStart = left.startMinute + leftDayOffset * 1440
  const leftEnd = left.endMinute + leftDayOffset * 1440
  const rightStart = right.startMinute + rightDayOffset * 1440
  const rightEnd = right.endMinute + rightDayOffset * 1440
  return leftStart < rightEnd + bufferMinutes
    && rightStart < leftEnd + bufferMinutes
}

export function assertBookingTransition(current: BookingStatus, action: BookingAction) {
  const transitions: Record<BookingAction, { from: BookingStatus; to: BookingStatus }> = {
    confirm: { from: 'pending', to: 'confirmed' },
    reject: { from: 'pending', to: 'rejected' },
    cancel: { from: 'confirmed', to: 'cancelled' },
    in_progress: { from: 'confirmed', to: 'in_progress' },
    complete: { from: 'in_progress', to: 'completed' },
  }
  const transition = transitions[action]
  if (current !== transition.from) {
    throw new Error(`A ${current} booking cannot be ${action === 'in_progress' ? 'started' : action === 'complete' ? 'completed' : `${action}ed`}.`)
  }
  return transition.to
}
