import { describe, expect, it } from 'vitest'
import { bookingServices } from './services'

describe('customer booking service catalog', () => {
  it('provides the four stable services with the supplied descriptions and INR prices', () => {
    expect(bookingServices.map(({ id, name, description, price }) => ({
      id,
      name,
      description,
      price,
    }))).toEqual([
      {
        id: 'nail-art',
        name: 'Nail Art',
        description: 'Creative nail art and personalized designs.',
        price: { amount: 1500, currency: 'INR' },
      },
      {
        id: 'nail-extension',
        name: 'Nail Extension',
        description: 'Elegant nail extensions to complement your style.',
        price: { amount: 1000, currency: 'INR' },
      },
      {
        id: 'mehandi',
        name: 'Mehandi',
        description: 'Beautiful traditional mehndi designs.',
        price: { amount: 100, currency: 'INR' },
      },
      {
        id: 'facial',
        name: 'Facial',
        description: 'A refreshing facial beauty treatment.',
        price: { amount: 1000, currency: 'INR' },
      },
    ])
    expect(new Set(bookingServices.map(({ coverImageURL }) => coverImageURL)).size).toBe(4)
  })
})
