import { QueryClient } from '@tanstack/react-query'

import { ClientError, NetworkError } from './client-error'

export function shouldRetryQuery(failureCount: number, error: Error) {
  if (error.name === 'AbortError' || failureCount >= 2) return false
  // A dropped connection may recover; a bug in a queryFn or select won't.
  if (error instanceof NetworkError) return true
  if (!(error instanceof ClientError)) return false

  // CSRF is retried by the transport; validation/auth errors need user action.
  const { status, errors } = error.response
  if (status < 500 || status === 503 || errors?.length) return false
  return true
}

// Create per browser app or server request. Never share an authenticated SSR cache.
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, retry: shouldRetryQuery },
      mutations: { retry: false },
    },
  })
}

let browserQueryClient: QueryClient | undefined

/**
 * One client per browser tab, shared by the React tree and route guards that run outside
 * React (`clientLoader`, TanStack Router `beforeLoad`). On the server every call returns a
 * fresh client, so no authenticated cache crosses requests.
 */
export function getQueryClient() {
  if (typeof window === 'undefined') return createQueryClient()
  browserQueryClient ??= createQueryClient()
  return browserQueryClient
}
