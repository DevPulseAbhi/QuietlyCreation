import type { DecodedIdToken } from 'firebase-admin/auth'
import { getAdminAuth } from './firebaseAdmin.js'
import { ApiError } from './apiError.js'

export type ApiRequest = {
  method?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}

export type ApiResponse = {
  setHeader(name: string, value: string): void
  status(code: number): ApiResponse
  json(body: unknown): void
}

type ApiHandler = (user: DecodedIdToken, body: unknown) => Promise<unknown>

function bearerToken(request: ApiRequest) {
  const header = request.headers.authorization
  if (typeof header !== 'string') {
    throw new ApiError(401, 'unauthenticated', 'Sign in before using this endpoint.')
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header)
  if (!match) {
    throw new ApiError(401, 'unauthenticated', 'A valid Firebase ID token is required.')
  }
  return match[1]
}

async function verifyUser(request: ApiRequest, adminOnly: boolean) {
  let decodedToken: DecodedIdToken
  try {
    decodedToken = await getAdminAuth().verifyIdToken(bearerToken(request), true)
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : ''
    if (code.startsWith('auth/')) {
      throw new ApiError(401, 'unauthenticated', 'Your sign-in has expired. Sign in again and retry.')
    }
    throw error
  }

  if (!decodedToken.uid) {
    throw new ApiError(401, 'unauthenticated', 'A valid Firebase account is required.')
  }
  if (adminOnly && decodedToken.admin !== true) {
    throw new ApiError(403, 'permission-denied', 'An administrator account is required for this action.')
  }
  return decodedToken
}

export function createApiHandler(
  routeName: string,
  adminOnly: boolean,
  handler: ApiHandler,
) {
  return async (request: ApiRequest, response: ApiResponse) => {
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('X-Content-Type-Options', 'nosniff')

    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST')
      response.status(405).json({
        error: { code: 'method-not-allowed', message: 'Use POST for this endpoint.' },
      })
      return
    }

    try {
      const user = await verifyUser(request, adminOnly)
      response.status(200).json(await handler(user, request.body))
    } catch (error) {
      if (error instanceof ApiError) {
        response.status(error.status).json({
          error: { code: error.code, message: error.message },
        })
        return
      }

      const message = error instanceof Error ? error.message : ''
      if (message.includes('FIREBASE_SERVICE_ACCOUNT_JSON')
        || message.includes('FIREBASE_PROJECT_ID does not match')) {
        console.error(`[api:${routeName}] Firebase Admin configuration error`, error)
        response.status(503).json({
          error: {
            code: 'failed-precondition',
            message: 'Booking API Firebase Admin credentials are missing or point to a different Firebase project. Configure FIREBASE_SERVICE_ACCOUNT_JSON and matching FIREBASE_PROJECT_ID on the server, then restart or redeploy.',
          },
        })
        return
      }

      console.error(`[api:${routeName}] Request failed`, error)
      response.status(500).json({
        error: { code: 'internal', message: 'The request could not be completed. Please try again later.' },
      })
    }
  }
}
