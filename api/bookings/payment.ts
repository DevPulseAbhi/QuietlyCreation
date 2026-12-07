import { recordOfflinePayment } from '../_lib/bookingService.js'
import { getAdminFirestore } from '../_lib/firebaseAdmin.js'
import { createApiHandler } from '../_lib/http.js'

export default createApiHandler('bookings.payment', true, (user, body) =>
  recordOfflinePayment(getAdminFirestore(), user, body))
