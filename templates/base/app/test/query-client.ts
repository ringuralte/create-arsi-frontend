import { QueryClient } from '@tanstack/react-query'

/**
 * A fresh client per test, without the app's retry and stale-time policy from
 * `app/lib/query-client.ts`: retries are off, so a failing request settles at once.
 */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}
