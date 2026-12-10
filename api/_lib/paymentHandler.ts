import { recordOfflinePayment } from './bookingService.js'
import { getAdminFirestore } from './firebaseAdmin.js'
import { createApiHandler } from './http.js'

export default createApiHandler('bookings.payment', true, (user, body) =>
  recordOfflinePayment(getAdminFirestore(), user, body))
