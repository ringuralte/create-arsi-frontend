import { ClientError } from '../client-error'

/**
 * Everything the frontend knows about the backend being Laravel: Sanctum's CSRF cookie and 419,
 * and Lighthouse's error shapes. The transport (`../graphql-client.ts`) asks these functions
 * instead of hard-coding the rules. For another backend, replace this file and its tests.
 */

/** Sanctum sets the XSRF-TOKEN cookie from this endpoint. */
export function csrfCookieUrl(baseUrl: string) {
  return `${baseUrl.replace(/\/$/, '')}/sanctum/csrf-cookie`
}

/** Sanctum expects the XSRF-TOKEN cookie echoed in this header on state-changing requests. */
export const XSRF_HEADER = 'X-XSRF-TOKEN'

/** Laravel URL-encodes the cookie value; send it decoded. A malformed encoding is sent as is. */
export function readXsrfToken(cookie: string): string | undefined {
  const value = cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('XSRF-TOKEN='))
    ?.slice(11)
  if (!value) return undefined
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** Laravel answers an expired CSRF token with 419: fetch a new cookie and retry once. */
export function shouldRefreshCsrf(error: unknown): boolean {
  return error instanceof ClientError && error.response.status === 419
}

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

/** Lighthouse puts form field messages in `extensions.validation` (`{ 'input.email': [...] }`). */
export function validationMessages(error: { message: string; extensions?: unknown }): string[] {
  const validation: unknown =
    error.extensions && typeof error.extensions === 'object'
      ? (error.extensions as Record<string, unknown>).validation
      : undefined
  if (!validation || typeof validation !== 'object') return []
  return Object.values(validation).flatMap((value: unknown) =>
    Array.isArray(value)
      ? value.filter((message): message is string => typeof message === 'string')
      : []
  )
}
