import { GraphQLError } from 'graphql'
import { ClientError } from 'graphql-request'
import { describe, expect, it, vi } from 'vitest'
import { createQueryClient, getQueryClient, shouldRetryQuery } from './query-client'
import { viewerKeys } from './viewer-queries'

describe('query policy', () => {
  it('does not retry authentication, validation, CSRF or maintenance responses', () => {
    for (const status of [200, 400, 401, 403, 419, 422, 503]) {
      const error = new ClientError({ status, body: 'Request failed', headers: new Headers(), errors: [new GraphQLError('Request failed')] }, { query: '{ viewer { id } }' })
      expect(shouldRetryQuery(0, error)).toBe(false)
    }
  })

  it('bounds transient retries and never retries mutations', () => {
    expect(shouldRetryQuery(0, new TypeError('Failed to fetch'))).toBe(true)
    expect(shouldRetryQuery(2, new TypeError('Failed to fetch'))).toBe(false)
    expect(shouldRetryQuery(0, new DOMException('Aborted', 'AbortError'))).toBe(false)
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false)
  })

  it('isolates cache state between app or SSR instances', () => {
    const first = createQueryClient()
    first.setQueryData(viewerKeys.all, { id: 'private-user' })
    expect(createQueryClient().getQueryData(viewerKeys.all)).toBeUndefined()
  })

  it('shares one client per browser tab but never on the server', () => {
    expect(getQueryClient()).not.toBe(getQueryClient())
    vi.stubGlobal('window', {})
    expect(getQueryClient()).toBe(getQueryClient())
  })
})
