import { addDoc, collection, deleteDoc, doc, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore'
import { firestoreDb } from '../../lib/firebase'
import { FirebaseServiceError, toFirebaseServiceError } from '../../lib/firebaseErrors'
import { bookingServices } from '../../data/services'
import { validateServiceInput, type ServiceInput } from './serviceSchema'

const initialServiceSeeds: Array<{ id: string; input: ServiceInput }> = bookingServices.map(
  (service, sortOrder) => ({
    id: service.id,
    input: {
      categoryId: service.categoryId,
      categoryName: service.categoryName,
      name: service.name,
      description: service.description,
      durationMinutes: service.durationMinutes,
      price: service.price,
      coverImageURL: service.coverImageURL,
      isPublished: true,
      sortOrder,
    },
  }),
)

export type InitialServiceSeedResult = {
  createdIds: string[]
  existingIds: string[]
}

function requireFirestore() {
  if (!firestoreDb) {
    throw new FirebaseServiceError('Firebase Firestore is not configured.')
  }
  return firestoreDb
}

export async function seedInitialServices(): Promise<InitialServiceSeedResult> {
  const db = requireFirestore()
  try {
    return await runTransaction(db, async (transaction) => {
      const serviceRefs = initialServiceSeeds.map(({ id }) => doc(db, 'services', id))
      const snapshots = await Promise.all(serviceRefs.map((serviceRef) => transaction.get(serviceRef)))

      const createdIds: string[] = []
      const existingIds: string[] = []
      initialServiceSeeds.forEach(({ id, input }, index) => {
        if (snapshots[index].exists()) {
          existingIds.push(id)
          return
        }

        transaction.set(serviceRefs[index], {
          ...validateServiceInput(input),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
        createdIds.push(id)
      })

      return { createdIds, existingIds }
    })
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to seed services. Only an authorized administrator can publish services.')
  }
}

export async function createService(input: ServiceInput): Promise<string> {
  const service = validateServiceInput(input)
  const db = requireFirestore()

  try {
    const serviceRef = await addDoc(collection(db, 'services'), {
      ...service,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return serviceRef.id
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to create the service. Only an authorized administrator can manage services.')
  }
}

export async function updateService(serviceId: string, input: ServiceInput): Promise<void> {
  if (!serviceId.trim()) {
    throw new FirebaseServiceError('A service document ID is required.')
  }

  const service = validateServiceInput(input)
  const db = requireFirestore()
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      ...service,
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to update the service. Only an authorized administrator can manage services.')
  }
}

export async function deleteService(serviceId: string): Promise<void> {
  if (!serviceId.trim()) {
    throw new FirebaseServiceError('A service document ID is required.')
  }

  const db = requireFirestore()
  try {
    await deleteDoc(doc(db, 'services', serviceId))
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to delete the service. Only an authorized administrator can manage services.')
  }
}
