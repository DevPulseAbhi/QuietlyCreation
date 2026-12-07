import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import type { GalleryDocument } from '../firestore/types'
import { firestoreDb, firebaseAuth, firebaseStorage } from '../../lib/firebase'
import { FirebaseServiceError, toFirebaseServiceError } from '../../lib/firebaseErrors'

export type AdminGalleryItem = GalleryDocument & { id: string }

export type GalleryInput = Omit<GalleryDocument, 'createdAt' | 'updatedAt' | 'imageURL' | 'storagePath'>

const maximumImageSize = 10 * 1024 * 1024
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp']

function requireServices() {
  if (!firestoreDb || !firebaseStorage) {
    throw new FirebaseServiceError('Firebase Firestore and Storage must both be configured.')
  }
  const uid = firebaseAuth?.currentUser?.uid
  if (!uid) {
    throw new FirebaseServiceError('Sign in with an authorized admin account to manage gallery images.')
  }
  return { db: firestoreDb, storage: firebaseStorage, uid }
}

function requiredText(fields: DocumentData, key: string, maximumLength: number) {
  const value = fields[key]
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maximumLength) {
    throw new FirebaseServiceError(`Gallery ${key} must be a non-empty value of at most ${maximumLength} characters.`)
  }
  return value.trim()
}

function parseGalleryItem(id: string, fields: DocumentData): AdminGalleryItem {
  if (fields.status !== 'draft' && fields.status !== 'approved' && fields.status !== 'rejected') {
    throw new FirebaseServiceError(`Gallery item ${id} has an invalid publication status.`)
  }
  if (typeof fields.isFeatured !== 'boolean'
    || !Number.isInteger(fields.sortOrder)
    || typeof fields.sortOrder !== 'number'
    || !(fields.createdAt instanceof Timestamp)) {
    throw new FirebaseServiceError(`Gallery item ${id} has invalid display or timestamp data.`)
  }
  if (fields.updatedAt != null && !(fields.updatedAt instanceof Timestamp)) {
    throw new FirebaseServiceError(`Gallery item ${id} has an invalid updatedAt timestamp.`)
  }
  if (typeof fields.description !== 'string') {
    throw new FirebaseServiceError(`Gallery item ${id} has an invalid description.`)
  }
  const storagePath = fields.storagePath == null ? undefined : requiredText(fields, 'storagePath', 512)
  if (storagePath && !storagePath.startsWith('gallery/')) {
    throw new FirebaseServiceError(`Gallery item ${id} has an invalid Storage path.`)
  }

  return {
    id,
    title: requiredText(fields, 'title', 120),
    description: fields.description,
    altText: requiredText(fields, 'altText', 300),
    imageURL: requiredText(fields, 'imageURL', 2048),
    storagePath,
    categoryId: requiredText(fields, 'categoryId', 80),
    status: fields.status,
    isFeatured: fields.isFeatured,
    sortOrder: fields.sortOrder,
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
  }
}

function validateGalleryInput(input: GalleryInput) {
  const title = input.title.trim()
  const description = input.description.trim()
  const altText = input.altText.trim()
  const categoryId = input.categoryId.trim()
  if (!title || title.length > 120 || description.length > 2000 || !altText || altText.length > 300
    || !categoryId || categoryId.length > 80 || !Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    throw new FirebaseServiceError('Check the gallery title, description, alt text, category and sort order.')
  }
  if (input.status !== 'draft' && input.status !== 'approved' && input.status !== 'rejected') {
    throw new FirebaseServiceError('Choose a valid gallery publication status.')
  }
  return { ...input, title, description, altText, categoryId }
}

function validateImage(file: File) {
  if (!allowedImageTypes.includes(file.type)) {
    throw new FirebaseServiceError('Choose a JPEG, PNG or WebP gallery image.')
  }
  if (file.size === 0 || file.size > maximumImageSize) {
    throw new FirebaseServiceError('Gallery images must be smaller than 10 MB.')
  }
}

async function uploadGalleryImage(file: File, uid: string, itemId: string) {
  validateImage(file)
  const { storage } = requireServices()
  const safeFilename = file.name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-80) || 'image'
  const storagePath = `gallery/${uid}/${itemId}/${Date.now()}-${safeFilename}`
  const imageRef = ref(storage, storagePath)
  await uploadBytes(imageRef, file, { contentType: file.type })
  return { storagePath, imageURL: await getDownloadURL(imageRef) }
}

export function subscribeAdminGallery(
  onData: (items: AdminGalleryItem[]) => void,
  onError: (error: Error) => void,
) {
  const { db } = requireServices()
  return onSnapshot(
    query(collection(db, 'gallery'), orderBy('sortOrder')),
    (snapshot) => {
      try {
        onData(snapshot.docs.map((item) => parseGalleryItem(item.id, item.data())))
      } catch (error) {
        onError(toFirebaseServiceError(error, 'Unable to read gallery items.'))
      }
    },
    (error) => onError(toFirebaseServiceError(error, 'Unable to listen for gallery items.')),
  )
}

export async function saveGalleryItem(input: GalleryInput, imageFile: File | null, itemId?: string) {
  const normalized = validateGalleryInput(input)
  const { db, storage, uid } = requireServices()
  if (!itemId && !imageFile) {
    throw new FirebaseServiceError('Choose an image when creating a gallery item.')
  }

  const itemRef = itemId ? doc(db, 'gallery', itemId) : doc(collection(db, 'gallery'))
  let uploaded: { storagePath: string; imageURL: string } | null = null
  let firestoreCommitted = false
  try {
    if (imageFile) {
      uploaded = await uploadGalleryImage(imageFile, uid, itemRef.id)
    }

    if (itemId) {
      const current = await getDoc(itemRef)
      if (!current.exists()) {
        throw new FirebaseServiceError('This gallery item no longer exists.')
      }
      const previousStoragePath = current.data().storagePath
      await updateDoc(itemRef, {
        ...normalized,
        ...(uploaded ?? {}),
        updatedAt: serverTimestamp(),
      })
      firestoreCommitted = true
      if (uploaded && typeof previousStoragePath === 'string' && previousStoragePath.startsWith('gallery/')) {
        try {
          await deleteObject(ref(storage, previousStoragePath))
        } catch (error) {
          throw new FirebaseServiceError(
            `Gallery details were saved, but the previous image could not be removed: ${getFirebaseErrorText(error)}`,
          )
        }
      }
    } else {
      await setDoc(itemRef, {
        ...normalized,
        ...uploaded,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      firestoreCommitted = true
    }
    return itemRef.id
  } catch (error) {
    if (uploaded && !firestoreCommitted) {
      try {
        await deleteObject(ref(storage, uploaded.storagePath))
      } catch (cleanupError) {
        throw new FirebaseServiceError(
          `Unable to save the gallery item, and its uploaded image could not be cleaned up: ${getFirebaseErrorText(cleanupError)}`,
        )
      }
    }
    throw toFirebaseServiceError(error, 'Unable to save the gallery item.')
  }
}

function getFirebaseErrorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

export async function deleteGalleryItem(itemId: string) {
  const { db, storage } = requireServices()
  const itemRef = doc(db, 'gallery', itemId)
  try {
    const snapshot = await getDoc(itemRef)
    if (!snapshot.exists()) {
      throw new FirebaseServiceError('This gallery item no longer exists.')
    }
    const storagePath = snapshot.data().storagePath
    await deleteDoc(itemRef)
    if (typeof storagePath === 'string' && storagePath.startsWith('gallery/')) {
      try {
        await deleteObject(ref(storage, storagePath))
      } catch (error) {
        throw new FirebaseServiceError(
          `The gallery item was deleted, but its Storage image could not be removed: ${getFirebaseErrorText(error)}`,
        )
      }
    }
  } catch (error) {
    throw toFirebaseServiceError(error, 'Unable to delete the gallery item.')
  }
}
