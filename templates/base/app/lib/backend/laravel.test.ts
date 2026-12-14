import { describe, expect, it } from 'vitest'

import { ClientError } from '../client-error'
import {
  XSRF_HEADER,
  csrfCookieUrl,
  isAuthenticationError,
  readXsrfToken,
  shouldRefreshCsrf,
  validationMessages,
} from './laravel'

// The only tests that know the backend is Laravel (Sanctum + Lighthouse). A project on another
// backend replaces laravel.ts and this file; screen and e2e tests use ~/test's neutral builders.

function clientError(status: number, errors?: { message: string; extensions?: unknown }[]) {
  return new ClientError(
    { status, headers: new Headers(), body: '', errors: errors as never },
    { query: '{ me { id } }' }
  )
}

describe('Sanctum CSRF', () => {
  it('fetches the cookie from /sanctum/csrf-cookie and echoes it in X-XSRF-TOKEN', () => {
    expect(csrfCookieUrl('https://api.example.test/')).toBe(
      'https://api.example.test/sanctum/csrf-cookie'
    )
    expect(XSRF_HEADER).toBe('X-XSRF-TOKEN')
  })

  it('reads and decodes XSRF-TOKEN among other cookies', () => {
    expect(readXsrfToken('other=yes;XSRF-TOKEN=abc%3D; theme=dark')).toBe('abc=')
    expect(readXsrfToken('theme=dark')).toBeUndefined()
    expect(readXsrfToken('')).toBeUndefined()
  })

  it('keeps a malformed encoding as sent', () => {
    expect(readXsrfToken('XSRF-TOKEN=%E0%A4%A')).toBe('%E0%A4%A')
  })

  it('refreshes after a 419 and nothing else', () => {
    expect(shouldRefreshCsrf(clientError(419))).toBe(true)
    for (const status of [401, 403, 500]) expect(shouldRefreshCsrf(clientError(status))).toBe(false)
    expect(shouldRefreshCsrf(new TypeError('Failed to fetch'))).toBe(false)
  })
})

describe('isAuthenticationError', () => {
  it.each([
    ['HTTP 401', clientError(401)],
    ['Lighthouse Unauthenticated.', clientError(200, [{ message: 'Unauthenticated.' }])],
    [
      'UNAUTHENTICATED code',
      clientError(200, [{ message: 'No session', extensions: { code: 'UNAUTHENTICATED' } }]),
    ],
    [
      'authentication category',
      clientError(200, [{ message: 'No session', extensions: { category: 'authentication' } }]),
    ],
  ])('detects %s', (_, error) => {
    expect(isAuthenticationError(error)).toBe(true)
  })

  it.each([
    ['CSRF mismatch after retry', clientError(419)],
    ['forbidden', clientError(403)],
    ['server error', clientError(500)],
    ['GraphQL error', clientError(200, [{ message: 'Invalid username/password combination' }])],
    ['network failure', new TypeError('Failed to fetch')],
    ['abort', new DOMException('Aborted', 'AbortError')],
  ])('ignores %s', (_, error) => {
    expect(isAuthenticationError(error)).toBe(false)
  })
})

describe('validationMessages', () => {
  it('reads Lighthouse field messages from extensions.validation', () => {
    expect(
      validationMessages({
        message: 'Validation failed for the field [save].',
        extensions: {
          validation: { 'input.email': ['Invalid email'], 'input.name': ['Required'] },
        },
      })
    ).toEqual(['Invalid email', 'Required'])
  })

  it('returns nothing for errors without usable field messages', () => {
    expect(validationMessages({ message: 'Boom' })).toEqual([])
    expect(validationMessages({ message: 'x', extensions: { validation: { email: [] } } })).toEqual(
      []
    )
    expect(validationMessages({ message: 'x', extensions: { validation: { email: 1 } } })).toEqual(
      []
    )
  })
})
