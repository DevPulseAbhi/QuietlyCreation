import { Timestamp } from 'firebase/firestore'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
}))

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>()
  return {
    ...actual,
    collection: firestoreMocks.collection,
    getDocs: firestoreMocks.getDocs,
    query: firestoreMocks.query,
    where: firestoreMocks.where,
  }
})

vi.mock('../../lib/firebase', () => ({ firestoreDb: {} }))

import { listPublishedServices } from './firestoreService'

const makeServiceDocument = () => {
  const timestamp = Timestamp.now()
  return {
    categoryId: 'test-category',
    categoryName: 'Test category',
    name: 'Test service',
    description: 'Test service description.',
    durationMinutes: 45,
    price: { amount: 25, currency: 'USD' },
    coverImageURL: null,
    isPublished: true,
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

describe('listPublishedServices', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    firestoreMocks.collection.mockReturnValue('services-collection')
    firestoreMocks.where.mockReturnValue('published-filter')
    firestoreMocks.query.mockReturnValue('published-query')
  })

  it('queries the services collection using isPublished === true and maps valid documents', async () => {
    firestoreMocks.getDocs.mockResolvedValue({
      docs: [{ id: 'service-id', data: makeServiceDocument }],
    })

    const services = await listPublishedServices()

    expect(firestoreMocks.collection).toHaveBeenCalledWith({}, 'services')
    expect(firestoreMocks.where).toHaveBeenCalledWith('isPublished', '==', true)
    expect(services).toHaveLength(1)
    expect(services[0]).toMatchObject({
      id: 'service-id',
      name: 'Test service',
      isPublished: true,
      isPlaceholder: false,
    })
  })

  it('returns an empty result only when Firestore returns no matching documents', async () => {
    firestoreMocks.getDocs.mockResolvedValue({ docs: [] })

    await expect(listPublishedServices()).resolves.toEqual([])
  })

  it('preserves Firestore permission errors instead of returning an empty result', async () => {
    firestoreMocks.getDocs.mockRejectedValue(Object.assign(
      new Error('Missing or insufficient permissions.'),
      { code: 'permission-denied' },
    ))

    const request = listPublishedServices()
    await expect(request).rejects.toThrow(
      'Firebase denied this request. Check the deployed Firestore rules and your account permissions.',
    )
    await expect(request).rejects.toHaveProperty('code', 'permission-denied')
  })

  it('rejects invalid published documents instead of treating them as absent', async () => {
    firestoreMocks.getDocs.mockResolvedValue({
      docs: [{
        id: 'invalid-service',
        data: () => ({ ...makeServiceDocument(), price: { amount: -1, currency: 'USD' } }),
      }],
    })

    await expect(listPublishedServices()).rejects.toThrow('Service price must have a non-negative amount')
  })
})
