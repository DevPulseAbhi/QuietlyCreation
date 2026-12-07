import { describe, expect, it } from 'vitest'
import { bookingServices } from '../data/services'
import { mergePublishedServices, type PublicService } from './usePublicServices'

describe('public service catalog', () => {
  it('shows only published Firestore services while reusing local images for known service IDs', () => {
    const updatedNailArt: PublicService = {
      ...bookingServices[0],
      name: 'Published Nail Art Menu',
      price: { amount: 1750, currency: 'INR' },
      coverImageURL: null,
    }
    const customService: PublicService = {
      ...bookingServices[0],
      id: 'custom-service',
      name: 'Custom Service',
      price: { amount: 2500, currency: 'INR' },
    }

    const services = mergePublishedServices([updatedNailArt, customService])

    expect(services.map((service) => service.id)).toEqual(['nail-art', 'custom-service'])
    expect(services[0]).toMatchObject({
      name: 'Published Nail Art Menu',
      price: { amount: 1750, currency: 'INR' },
      coverImageURL: bookingServices[0].coverImageURL,
    })
  })
})
