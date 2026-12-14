import { validationMessages } from './backend/laravel'
import { ClientError, NetworkError } from './client-error'

/** What users see when a request fails without GraphQL errors. Edit the wording here. */
export const transportErrorMessages = {
  signIn: 'Your session has expired. Please sign in again.',
  // Laravel's "Page Expired": the CSRF token failed even after the transport refreshed it.
  pageExpired: 'This page has expired. Reload it and try again.',
  forbidden: "You don't have permission to do that.",
  tooManyRequests: 'Too many requests. Wait a moment and try again.',
  unavailable: 'The service is temporarily unavailable. Try again later.',
  server: 'Something went wrong on the server. Try again later.',
  unexpected: 'The server sent an unexpected response. Try again.',
  network: "Can't reach the server. Check your connection and try again.",
  unknown: 'An unexpected error occurred.',
} as const

function statusMessage(status: number) {
  if (status === 401) return transportErrorMessages.signIn
  if (status === 419) return transportErrorMessages.pageExpired
  if (status === 403) return transportErrorMessages.forbidden
  if (status === 429) return transportErrorMessages.tooManyRequests
  if (status === 503) return transportErrorMessages.unavailable
  if (status >= 500) return transportErrorMessages.server
  return transportErrorMessages.unexpected
}

/**
 * Messages to show the user: field validation messages or GraphQL error messages when the backend
 * sent them, otherwise a fixed message for the failure. Never shows the raw response body or the
 * request variables.
 */
export function parseGraphqlErrors(error: unknown): string[] {
  if (error instanceof ClientError) {
    const messages = (error.response.errors ?? []).flatMap((entry) => {
      const fieldMessages = validationMessages(entry)
      return fieldMessages.length ? fieldMessages : [entry.message]
    })
    return messages.length ? messages : [statusMessage(error.response.status)]
  }
  if (error instanceof NetworkError) return [transportErrorMessages.network]
  // Errors the app throws itself carry messages written for users.
  return [error instanceof Error ? error.message : transportErrorMessages.unknown]
}
