import { describe, expect, it } from 'vitest'

import { createTestQueryClient } from '~/test/query-client'

import { clearIdentity } from './clear-identity'
import { viewerKeys } from './viewer-queries'

describe('clearIdentity', () => {
  it("drops the previous user's cached data", async () => {
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(viewerKeys.all, { viewer: { id: '1', name: 'Alex Morgan' } })

    await clearIdentity(queryClient)

    expect(queryClient.getQueryData(viewerKeys.all)).toBeUndefined()
    expect(queryClient.getQueryCache().getAll()).toEqual([])
  })

  it('stops a request in flight from writing the old user back into the cache', async () => {
    const queryClient = createTestQueryClient()
    let answer: (value: unknown) => void = () => undefined
    const request = queryClient.fetchQuery({
      queryKey: viewerKeys.all,
      queryFn: () => new Promise((resolve) => (answer = resolve)),
    })

    await clearIdentity(queryClient)
    answer({ viewer: { id: '1', name: 'Alex Morgan' } })
    await request.catch(() => undefined)

    expect(queryClient.getQueryData(viewerKeys.all)).toBeUndefined()
  })
})
