import { updateBookingStatus } from '../_lib/bookingService.js'
import { getAdminFirestore } from '../_lib/firebaseAdmin.js'
import { createApiHandler } from '../_lib/http.js'

export default createApiHandler('bookings.status', true, (user, body) =>
  updateBookingStatus(getAdminFirestore(), user, body))
