import { getAdminFirestore } from '../_lib/firebaseAdmin.js'
import type { ApiRequest, ApiResponse } from '../_lib/http.js'
import { createHash } from 'node:crypto'

export default async function listPublicReviews(_request: ApiRequest, response: ApiResponse) {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (_request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    response.status(405).json({ error: { code: 'method-not-allowed', message: 'Use GET for this endpoint.' } })
    return
  }
  try {
    const snapshot = await getAdminFirestore().collection('reviews').where('status', '==', 'approved').get()
    const reviews = snapshot.docs.map((item) => {
      const data = item.data()
      return {
        id: typeof data.publicId === 'string' ? data.publicId : createHash('sha256').update(item.id).digest('hex').slice(0, 20),
        serviceName: typeof data.serviceName === 'string' ? data.serviceName : 'Service',
        rating: typeof data.rating === 'number' ? data.rating : 0,
        title: typeof data.title === 'string' ? data.title : '',
        text: typeof data.text === 'string' ? data.text : '',
        verifiedBooking: data.verifiedBooking === true,
        createdAt: data.createdAt?.toDate?.().toISOString?.() ?? null,
      }
    }).sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''))
    response.status(200).json({ reviews })
  } catch (error) {
    console.error('[api:reviews.list] Request failed', error)
    response.status(500).json({ error: { code: 'internal', message: 'Approved reviews are temporarily unavailable.' } })
  }
}
