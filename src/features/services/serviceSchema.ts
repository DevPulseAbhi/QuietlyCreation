import { Timestamp } from 'firebase/firestore'
import type { PublishedService, ServiceDocument } from '../firestore/types'
import { FirebaseServiceError } from '../../lib/firebaseErrors'

export type ServiceInput = Omit<ServiceDocument, 'createdAt' | 'updatedAt'>

const serviceInputKeys = [
  'categoryId',
  'categoryName',
  'name',
  'description',
  'durationMinutes',
  'price',
  'coverImageURL',
  'isPublished',
  'sortOrder',
]

type Fields = Record<string, unknown>

function asFields(value: unknown): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new FirebaseServiceError('A service document must contain an object.')
  }
  return value as Fields
}

function requiredText(fields: Fields, key: string, maximumLength: number) {
  const value = fields[key]
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maximumLength) {
    throw new FirebaseServiceError(`Service ${key} must be a non-empty string of at most ${maximumLength} characters.`)
  }
  return value.trim()
}

function optionalImageUrl(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  if (typeof value !== 'string' || value.length > 2048) {
    throw new FirebaseServiceError('Service coverImageURL must be a valid HTTP(S) URL or empty.')
  }
  const isLocalAsset = /^\/assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value)
  if (isLocalAsset) {
    return value
  }
  if (!/^https?:\/\//.test(value)) {
    throw new FirebaseServiceError('Service coverImageURL must be a valid HTTP(S) URL or empty.')
  }

  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('Unsupported URL protocol.')
    }
  } catch {
    throw new FirebaseServiceError('Service coverImageURL must be a valid HTTP(S) URL or empty.')
  }
  return value
}

function optionalPrice(value: unknown): ServiceInput['price'] {
  if (value === null || value === undefined) {
    return null
  }
  const price = asFields(value)
  if (
    typeof price.amount !== 'number'
    || !Number.isFinite(price.amount)
    || price.amount < 0
    || typeof price.currency !== 'string'
    || !/^[A-Z]{3}$/.test(price.currency)
  ) {
    throw new FirebaseServiceError('Service price must have a non-negative amount and a three-letter uppercase currency code.')
  }
  return { amount: price.amount, currency: price.currency }
}

function optionalDuration(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null
  }
  if (!Number.isInteger(value) || typeof value !== 'number' || value < 1 || value > 1440) {
    throw new FirebaseServiceError('Service durationMinutes must be a whole number between 1 and 1440, or empty.')
  }
  return value
}

function validateInputFields(value: unknown): ServiceInput {
  const fields = asFields(value)
  const providedKeys = Object.keys(fields)
  if (
    providedKeys.length !== serviceInputKeys.length
    || serviceInputKeys.some((key) => !Object.prototype.hasOwnProperty.call(fields, key))
  ) {
    throw new FirebaseServiceError('Service data does not match the supported service schema.')
  }

  if (typeof fields.isPublished !== 'boolean') {
    throw new FirebaseServiceError('Service isPublished must be a boolean.')
  }
  if (!Number.isInteger(fields.sortOrder) || typeof fields.sortOrder !== 'number' || fields.sortOrder < 0) {
    throw new FirebaseServiceError('Service sortOrder must be a non-negative whole number.')
  }

  return {
    categoryId: requiredText(fields, 'categoryId', 80),
    categoryName: requiredText(fields, 'categoryName', 100),
    name: requiredText(fields, 'name', 120),
    description: requiredText(fields, 'description', 2000),
    durationMinutes: optionalDuration(fields.durationMinutes),
    price: optionalPrice(fields.price),
    coverImageURL: optionalImageUrl(fields.coverImageURL),
    isPublished: fields.isPublished,
    sortOrder: fields.sortOrder,
  }
}

export function validateServiceInput(value: unknown): ServiceInput {
  return validateInputFields(value)
}

export function parsePublishedService(id: string, value: unknown): PublishedService {
  const fields = asFields(value)
  const input = validateInputFields({
    categoryId: fields.categoryId,
    categoryName: fields.categoryName,
    name: fields.name,
    description: fields.description,
    durationMinutes: fields.durationMinutes,
    price: fields.price,
    coverImageURL: fields.coverImageURL,
    isPublished: fields.isPublished,
    sortOrder: fields.sortOrder,
  })

  if (!id || !input.isPublished) {
    throw new FirebaseServiceError('Only services with a document ID and isPublished set to true can be displayed.')
  }
  if (!(fields.createdAt instanceof Timestamp) || !(fields.updatedAt instanceof Timestamp)) {
    throw new FirebaseServiceError('Published service documents must include valid createdAt and updatedAt timestamps.')
  }

  return {
    ...input,
    isPublished: true,
    id,
    isPlaceholder: false,
  }
}
