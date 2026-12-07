import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { parsePublishedService, validateServiceInput } from './serviceSchema'

const serviceInput = () => ({
  categoryId: 'test-category',
  categoryName: 'Test category',
  name: 'Test service',
  description: 'Test service description.',
  durationMinutes: 45,
  price: { amount: 25, currency: 'USD' },
  coverImageURL: null,
  isPublished: true,
  sortOrder: 0,
})

describe('service schema', () => {
  it('accepts a valid service input without adding business data', () => {
    expect(validateServiceInput(serviceInput())).toEqual(serviceInput())
  })

  it('rejects invalid publication, price and duration fields', () => {
    expect(() => validateServiceInput({ ...serviceInput(), isPublished: 'true' }))
      .toThrow('Service isPublished must be a boolean.')
    expect(() => validateServiceInput({
      ...serviceInput(),
      price: { amount: -1, currency: 'USD' },
    })).toThrow('Service price must have a non-negative amount')
    expect(() => validateServiceInput({ ...serviceInput(), durationMinutes: 0 }))
      .toThrow('Service durationMinutes must be a whole number')
  })

  it('accepts safe local service image paths and rejects traversal paths', () => {
    expect(validateServiceInput({
      ...serviceInput(),
      coverImageURL: '/assets/services/facial.jpg',
    }).coverImageURL).toBe('/assets/services/facial.jpg')
    expect(() => validateServiceInput({
      ...serviceInput(),
      coverImageURL: '/assets/../.env',
    })).toThrow('Service coverImageURL must be a valid HTTP(S) URL or empty.')
  })

  it('maps only complete, published Firestore documents to the catalogue model', () => {
    const now = Timestamp.now()
    const parsed = parsePublishedService('service-id', {
      ...serviceInput(),
      createdAt: now,
      updatedAt: now,
    })

    expect(parsed).toMatchObject({
      id: 'service-id',
      name: 'Test service',
      isPublished: true,
      isPlaceholder: false,
    })
  })

  it('rejects unpublished documents and missing timestamps instead of hiding schema errors', () => {
    const now = Timestamp.now()
    expect(() => parsePublishedService('service-id', {
      ...serviceInput(),
      isPublished: false,
      createdAt: now,
      updatedAt: now,
    })).toThrow('Only services with a document ID')

    expect(() => parsePublishedService('service-id', serviceInput()))
      .toThrow('must include valid createdAt and updatedAt timestamps')
  })
})
