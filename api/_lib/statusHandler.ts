import { updateBookingStatus } from './bookingService.js'
import { getAdminFirestore } from './firebaseAdmin.js'
import { createApiHandler } from './http.js'

export default createApiHandler('bookings.status', true, (user, body) =>
  updateBookingStatus(getAdminFirestore(), user, body))
