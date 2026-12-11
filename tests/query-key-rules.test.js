import { describe, expect, it } from 'vitest'

import { lintFixture } from './lint-fixture.js'

const inlineKey = expect.objectContaining({
  code: 'query-keys(no-inline-query-key)',
  severity: 'error',
})
const preferOptions = expect.objectContaining({
  code: '@tanstack/query(prefer-query-options)',
  severity: 'error',
})
const missingKeyDep = expect.objectContaining({
  code: '@tanstack/query(exhaustive-deps)',
  severity: 'error',
})

describe('query-key lint rules in generated apps', () => {
  it('rejects an inline key passed to useQuery', async () => {
    const diagnostics = await lintFixture('query-keys/inline-use-query.tsx')
    expect(diagnostics).toContainEqual(inlineKey)
    expect(diagnostics).toContainEqual(preferOptions)
  })

  it('rejects an inline key in queryOptions outside a queries file', async () => {
    const diagnostics = await lintFixture('query-keys/inline-options.tsx')
    expect(diagnostics).toContainEqual(inlineKey)
    expect(diagnostics).toContainEqual(missingKeyDep)
  })

  it('rejects an inline key passed to invalidateQueries', async () => {
    expect(await lintFixture('query-keys/inline-invalidate.tsx')).toContainEqual(inlineKey)
  })

  it('accepts a key factory in a -queries.ts file', async () => {
    expect(await lintFixture('query-keys/thing-queries.ts')).toEqual([])
  })

  it('accepts components that use the factory and its options', async () => {
    expect(await lintFixture('query-keys/factory-use.tsx')).toEqual([])
  })

  it('rejects inline keys in a -queries.tsx file', async () => {
    expect(await lintFixture('query-keys/thing-queries.tsx')).toContainEqual(inlineKey)
  })
})
