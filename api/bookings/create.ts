import { createBookingRequest } from '../_lib/bookingService.js'
import { getAdminFirestore } from '../_lib/firebaseAdmin.js'
import { createApiHandler } from '../_lib/http.js'

export default createApiHandler('bookings.create', false, (user, body) =>
  createBookingRequest(getAdminFirestore(), user, body))
