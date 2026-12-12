import { describe, expect, it } from 'vitest'
import { mergePublishedServices, type PublicService } from './usePublicServices'

function service(overrides: Partial<PublicService> = {}): PublicService {
  return {
    id: 'current-service',
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Admin service',
    description: 'Configured in the admin service manager.',
    durationMinutes: null,
    price: null,
    coverImageURL: null,
    isPlaceholder: false,
    ...overrides,
  }
}

describe('public service catalog', () => {
  it('normalizes the known legacy category without changing service data', () => {
    expect(mergePublishedServices([service()])).toEqual([
      service({ categoryId: 'beauty-essentials', categoryName: 'Beauty Essentials' }),
    ])
  })

  it('maps category IDs to the seven menu categories', () => {
    expect(mergePublishedServices([
      service({ id: 'nails', categoryId: 'nail-studio' }),
      service({ id: 'skin', categoryId: 'facial', categoryName: 'Facial' }),
      service({ id: 'mehndi', categoryId: 'mehandi' }),
    ]).map(({ categoryId, categoryName }) => [categoryId, categoryName])).toEqual([
      ['nail-studio', 'Nail Studio'],
      ['skin-glow', 'Skin & Glow'],
      ['mehndi-art', 'Mehndi Art'],
    ])
  })
})
