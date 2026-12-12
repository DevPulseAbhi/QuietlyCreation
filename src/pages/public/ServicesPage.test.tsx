import { describe, expect, it } from 'vitest'
import { serviceCategories } from '../../features/services/serviceCategories'

describe('customer service categories', () => {
  it('defines only the seven supported menu categories', () => {
    expect(serviceCategories.map(({ name }) => name)).toEqual([
      'Nail Studio',
      'Skin & Glow',
      'Makeup Moments',
      'Mehndi Art',
      'Hair Styling',
      'Smooth Touch',
      'Beauty Essentials',
    ])
  })
})
