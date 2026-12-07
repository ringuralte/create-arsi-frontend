import { QueryClient } from '@tanstack/react-query'
import { ClientError } from 'graphql-request'

export function shouldRetryQuery(failureCount: number, error: Error) {
  if (error.name === 'AbortError' || failureCount >= 2) return false
  if (!(error instanceof ClientError)) return error instanceof TypeError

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
