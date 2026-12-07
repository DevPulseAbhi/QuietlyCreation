import { updateBookingStatus } from '../_lib/bookingService'
import { getAdminFirestore } from '../_lib/firebaseAdmin'
import { createApiHandler } from '../_lib/http'

export default createApiHandler('bookings.status', true, (user, body) =>
  updateBookingStatus(getAdminFirestore(), user, body))
