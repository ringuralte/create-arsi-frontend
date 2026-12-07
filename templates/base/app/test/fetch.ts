import { vi } from 'vitest'

export interface SentRequest {
  url: string
  method: string
  body: { query?: string; variables?: Record<string, unknown> } | undefined
  init: RequestInit
}

/** A JSON body, or the `operations` field of a multipart upload (files stay in `init.body`). */
function parseBody(body: RequestInit['body']): SentRequest['body'] {
  if (typeof body === 'string') return JSON.parse(body)
  if (body instanceof FormData) {
    const operations = body.get('operations')
    return typeof operations === 'string' ? JSON.parse(operations) : undefined
  }
  return undefined
}

/** Return a response for the requests the test expects; return nothing for anything else. */
type Respond = (request: SentRequest) => Response | undefined | Promise<Response | undefined>

const unhandled: string[] = []

/**
 * Replaces global `fetch` for one test, so requests still go through the real transport
 * (`app/lib/graphql-client.ts`). GraphQL bodies are parsed so `respond` can branch on the
 * operation with `isOperation`. A request `respond` does not answer fails the test in
 * `afterEach`, even when the component swallows the resulting error.
 * Vitest restores the real `fetch` after each test (`unstubGlobals` in vitest.config.ts).
 */
export function stubFetch(respond: Respond) {
  const sent: SentRequest[] = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : input.toString()
    const method = init.method ?? 'GET'
    const request = { url, method, body: parseBody(init.body), init }
    sent.push(request)
    const response = await respond(request)
    if (response) return response
    const operation = request.body?.query?.match(/\b(?:query|mutation)\s+(\w+)/)?.[1]
    unhandled.push(`${method} ${url}${operation ? ` (${operation})` : ''}`)
    throw new TypeError(`Unhandled request in test: ${method} ${url}`)
  })
  return sent
}

/** Called by `app/test/setup.ts` after each test. */
export function assertNoUnhandledRequests() {
  if (unhandled.length === 0) return
  const requests = unhandled.splice(0)
  throw new Error(`stubFetch received requests the test did not handle:\n${requests.join('\n')}`)
}

/** True when the request is the named GraphQL operation, e.g. `isOperation(request, 'Viewer')`. */
export function isOperation(request: SentRequest, name: string) {
  return new RegExp(`\\b(?:query|mutation)\\s+${name}\\b`).test(request.body?.query ?? '')
}

export function graphqlData(data: unknown) {
  return Response.json({ data })
}

/**
 * A GraphQL error with HTTP 200, as Laravel Lighthouse sends it. For an expired session use
 * `graphqlError('Unauthenticated.')`.
 */
export function graphqlError(message: string, extensions?: Record<string, unknown>) {
  return Response.json({ data: null, errors: [{ message, extensions }] })
}
