import { describe, expect, it } from 'vitest'
import { getFirebaseErrorMessage } from './firebaseErrors'

describe('Firebase Storage errors', () => {
  it('explains how to resolve an unavailable Storage bucket', () => {
    const error = Object.assign(new Error('Firebase Storage: An unknown error occurred.'), {
      code: 'storage/unknown',
    })

    expect(getFirebaseErrorMessage(error, 'Upload failed.')).toContain('default bucket exists')
    expect(getFirebaseErrorMessage(error, 'Upload failed.')).toContain('Storage rules are deployed')
  })

  it('preserves the server message returned by the Vercel booking API', () => {
    const error = Object.assign(new Error('The request could not be completed.'), { code: 'internal' })

    expect(getFirebaseErrorMessage(error, 'Booking failed.')).toBe('The request could not be completed.')
  })
})
