import { getAdminFirestore } from '../_lib/firebaseAdmin.js'
import { createApiHandler } from '../_lib/http.js'
import { submitBookingReview } from '../_lib/reviewService.js'

export default createApiHandler('reviews.submit', false, (user, body) =>
  submitBookingReview(getAdminFirestore(), user, body))
