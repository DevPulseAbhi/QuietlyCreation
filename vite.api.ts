import type { Connect, ViteDevServer } from 'vite'

const handlers: Record<string, string> = {
  '/api/bookings/create': '/api/_lib/createHandler.ts',
  '/api/bookings/status': '/api/_lib/statusHandler.ts',
  '/api/bookings/payment': '/api/_lib/paymentHandler.ts',
  '/api/reviews/submit': '/api/_lib/reviewSubmitHandler.ts',
  '/api/reviews/list': '/api/_lib/reviewListHandler.ts',
}

async function readBody(request: Connect.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > 1024 * 1024) throw new Error('Request body exceeds 1 MB.')
    chunks.push(buffer)
  }
  if (!size) return undefined
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
  catch { throw new Error('Request body must be valid JSON.') }
}

export function localBookingApi(server: ViteDevServer): Connect.NextHandleFunction {
  return async (request, response, next) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const modulePath = handlers[path]
    if (!modulePath) return next()

    try {
      const handler = (await server.ssrLoadModule(modulePath)).default
      const body = await readBody(request)
      await handler({ method: request.method, headers: request.headers, body }, {
        setHeader: (name: string, value: string) => response.setHeader(name, value),
        status(code: number) { response.statusCode = code; return this },
        json(value: unknown) {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(JSON.stringify(value))
        },
      })
    } catch (error) {
      server.ssrFixStacktrace(error as Error)
      response.statusCode = 400
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ error: { code: 'invalid-argument', message: error instanceof Error ? error.message : 'Invalid request.' } }))
    }
  }
}
