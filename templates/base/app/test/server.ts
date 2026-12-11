import { http, HttpResponse } from 'msw/http'
import { setupServer } from 'msw/node'

import { handlers } from './handlers'

const unhandled: string[] = []

/**
 * Last in line: a request no handler answered is recorded and fails as a network error. The
 * test then fails in `afterEach` (`msw-setup.ts`), even when the component swallows the error.
 */
const unhandledRequest = http.all('*', async ({ request }) => {
  const body = request.method === 'POST' ? await request.clone().text() : ''
  const operation = /\b(?:query|mutation)\s+(\w+)/.exec(body)?.[1]
  unhandled.push(`${request.method} ${request.url}${operation ? ` (${operation})` : ''}`)
  return HttpResponse.error()
})

/** The test network. Override a handler for one test with `server.use(...)`. */
export const server = setupServer(...handlers, unhandledRequest)

/** Throws, and clears the list, when a request reached no handler. */
export function assertNoUnhandledRequests() {
  if (unhandled.length === 0) return
  const requests = unhandled.splice(0)
  throw new Error(`No MSW handler answered these requests:\n${requests.join('\n')}`)
}
