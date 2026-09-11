import { describe, expect, it } from 'vitest'

import { createProjectStore } from './project-store'

describe('demo project API', () => {
  it('filters before paging and clamps invalid or emptied pages', async () => {
    const store = createProjectStore()
    const first = await store.list({ q: '', page: 1 })
    expect(first.items.map((item) => item.id)).toEqual(['website', 'dashboard', 'inventory'])
    expect(first.total).toBe(4)
    expect((await store.list({ q: '', page: 2 })).items.map((item) => item.id)).toEqual(['booking'])
    const filtered = await store.list({ q: ' WEBSITE ', page: 99 })
    expect(filtered.items.map((item) => item.id)).toEqual(['website'])
    expect(filtered.page).toBe(1)
    expect((await store.list({ q: '', page: -3 })).page).toBe(1)
    expect((await store.list({ q: 'missing', page: 4 })).lastPage).toBe(1)
  })

  it('creates, edits and deletes projects without changing another app store', async () => {
    const store = createProjectStore()
    const other = createProjectStore()
    const created = await store.save({ name: '  Team portal  ', status: 'Planning' })
    expect(created.name).toBe('Team portal')
    await store.save({ id: created.id, name: 'Team portal', status: 'Complete' })
    expect((await store.list({ q: 'Team portal', page: 1 })).items[0]?.status).toBe('Complete')
    expect((await other.list({ q: 'Team portal', page: 1 })).total).toBe(0)
    await store.remove(created.id)
    expect((await store.list({ q: 'Team portal', page: 1 })).total).toBe(0)
  })

  it('rejects invalid writes and unknown records without losing data', async () => {
    const store = createProjectStore()
    await expect(store.save({ name: ' ', status: 'Planning' })).rejects.toThrow()
    await expect(
      store.save({ id: 'missing', name: 'Valid name', status: 'Complete' })
    ).rejects.toThrow()
    await expect(store.remove('missing')).rejects.toThrow()
    expect((await store.list({ q: '', page: 1 })).total).toBe(4)
  })

  it('returns independent snapshots and honors query cancellation', async () => {
    const store = createProjectStore()
    const result = await store.list({ q: '', page: 1 })
    result.items[0]!.name = 'Changed outside the API'
    expect((await store.list({ q: 'Marketing website', page: 1 })).total).toBe(1)
    const controller = new AbortController()
    controller.abort()
    await expect(store.list({ q: '', page: 1 }, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})
