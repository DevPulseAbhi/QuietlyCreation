import { recordOfflinePayment } from '../_lib/bookingService'
import { getAdminFirestore } from '../_lib/firebaseAdmin'
import { createApiHandler } from '../_lib/http'

export default createApiHandler('bookings.payment', true, (user, body) =>
  recordOfflinePayment(getAdminFirestore(), user, body))
