import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestoreMocks = vi.hoisted(() => ({
  existingIds: new Set<string>(),
  writes: [] as Array<{ id: string; data: Record<string, unknown> }>,
  transaction: {
    get: vi.fn(),
    set: vi.fn(),
  },
  doc: vi.fn(),
  runTransaction: vi.fn(),
}))

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>()
  return {
    ...actual,
    doc: firestoreMocks.doc,
    runTransaction: firestoreMocks.runTransaction,
  }
})

vi.mock('../../lib/firebase', () => ({ firestoreDb: {} }))

import { seedInitialServices } from './serviceManagementService'

describe('seedInitialServices', () => {
  beforeEach(() => {
    firestoreMocks.existingIds.clear()
    firestoreMocks.writes.length = 0
    vi.resetAllMocks()
    firestoreMocks.doc.mockImplementation((_db: unknown, _collection: string, id: string) => ({ id }))
    firestoreMocks.transaction.get.mockImplementation(async (reference: { id: string }) => ({
      exists: () => firestoreMocks.existingIds.has(reference.id),
    }))
    firestoreMocks.transaction.set.mockImplementation((
      reference: { id: string },
      data: Record<string, unknown>,
    ) => {
      firestoreMocks.existingIds.add(reference.id)
      firestoreMocks.writes.push({ id: reference.id, data })
    })
    firestoreMocks.runTransaction.mockImplementation(async (
      _db: unknown,
      operation: (transaction: typeof firestoreMocks.transaction) => Promise<unknown>,
    ) => operation(firestoreMocks.transaction))
  })

  it('creates the four requested services once using stable IDs and never overwrites existing documents', async () => {
    const firstRun = await seedInitialServices()
    const secondRun = await seedInitialServices()

    expect(firstRun.createdIds).toEqual(['nail-art', 'nail-extension', 'mehandi', 'facial'])
    expect(firstRun.existingIds).toEqual([])
    expect(secondRun.createdIds).toEqual([])
    expect(secondRun.existingIds).toEqual(['nail-art', 'nail-extension', 'mehandi', 'facial'])
    expect(firestoreMocks.writes).toHaveLength(4)
    expect(firestoreMocks.writes.map(({ data }) => [
      data.name,
      data.description,
      (data.price as { amount: number }).amount,
      (data.price as { currency: string }).currency,
      data.durationMinutes,
      data.isPublished,
      data.coverImageURL,
    ])).toEqual([
      [
        'Nail Art',
        'Creative nail art and personalized designs.',
        1500,
        'INR',
        null,
        true,
        '/assets/gallery/pexels-jaki-kari-jelevi-2156985586-35491156.jpg',
      ],
      [
        'Nail Extension',
        'Elegant nail extensions to complement your style.',
        1000,
        'INR',
        null,
        true,
        '/assets/gallery/chelson-tamares-vtQHwU4F13s-unsplash.jpg',
      ],
      [
        'Mehandi',
        'Beautiful traditional mehndi designs.',
        100,
        'INR',
        null,
        true,
        '/assets/services/mehandi.jpg',
      ],
      [
        'Facial',
        'A refreshing facial beauty treatment.',
        1000,
        'INR',
        null,
        true,
        '/assets/services/facial.jpg',
      ],
    ])
  })
})
