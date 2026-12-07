import { ClientError } from 'graphql-request'

// Lighthouse's AuthenticationException message; it reports a missing session as HTTP 200.
const UNAUTHENTICATED_MESSAGE = 'Unauthenticated.'

function stringField(value: unknown, key: string): string | undefined {
  if (value === null || typeof value !== 'object' || !(key in value)) return undefined
  const field: unknown = (value as Record<string, unknown>)[key]
  return typeof field === 'string' ? field : undefined
}

/**
 * True when the request failed because there is no valid session, so signing in
 * fixes it. A 419 that survives the transport's CSRF retry, a 403, a network
 * failure or a 500 is not an authentication verdict and must not log the user out.
 */
export function isAuthenticationError(error: unknown): boolean {
  if (!(error instanceof ClientError)) return false
  if (error.response.status === 401) return true
  return (error.response.errors ?? []).some(
    ({ message, extensions }) =>
      message === UNAUTHENTICATED_MESSAGE ||
      stringField(extensions, 'code') === 'UNAUTHENTICATED' ||
      stringField(extensions, 'category') === 'authentication'
  )
}
