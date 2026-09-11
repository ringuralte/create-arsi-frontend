import { QueryClient } from '@tanstack/react-query'
import { expect, it } from 'vitest'

import { getProjectStore, projectKeys, projectListOptions } from './project-queries'

it('keeps demo writes and cached lists consistent across screen remounts', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } })
  try {
    const firstMount = getProjectStore(client)
    const added = await firstMount.save({ name: 'Team workspace', status: 'Planning' })
    const filters = { q: 'Team workspace', page: 1 }
    const cached = await client.fetchQuery(projectListOptions(firstMount, filters))
    expect(cached.items).toEqual([added])

    const remount = getProjectStore(client)
    await remount.remove(added.id)
    await client.invalidateQueries({ queryKey: projectKeys.lists() })
    expect((await client.fetchQuery(projectListOptions(remount, filters))).items).toEqual([])
  } finally {
    client.clear()
  }
})

it('isolates demo writes between app or SSR query clients', async () => {
  const first = new QueryClient()
  const second = new QueryClient()
  await getProjectStore(first).remove('website')
  expect((await getProjectStore(second).list({ q: 'website', page: 1 })).items).toHaveLength(1)
})
