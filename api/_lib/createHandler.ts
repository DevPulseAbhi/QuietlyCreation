import { createBookingRequest } from './bookingService.js'
import { getAdminFirestore } from './firebaseAdmin.js'
import { createApiHandler } from './http.js'

export default createApiHandler('bookings.create', false, (user, body) =>
  createBookingRequest(getAdminFirestore(), user, body))
