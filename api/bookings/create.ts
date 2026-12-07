import { createBookingRequest } from '../_lib/bookingService'
import { getAdminFirestore } from '../_lib/firebaseAdmin'
import { createApiHandler } from '../_lib/http'

export default createApiHandler('bookings.create', false, (user, body) =>
  createBookingRequest(getAdminFirestore(), user, body))
