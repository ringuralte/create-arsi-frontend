import { ClientError } from 'graphql-request'
import { describe, expect, it } from 'vitest'

import { isAuthenticationError } from './auth-error'

function clientError(status: number, errors?: { message: string; extensions?: unknown }[]) {
  return new ClientError(
    { status, headers: new Headers(), body: '', errors: errors as never },
    { query: '{ me { id } }' }
  )
}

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
