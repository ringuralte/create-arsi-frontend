// Both Vitest projects (unit and dom). See vitest.config.ts.
import { afterAll, afterEach, beforeAll } from 'vitest'

import { assertNoUnhandledRequests, server } from './server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  assertNoUnhandledRequests()
})
afterAll(() => server.close())
