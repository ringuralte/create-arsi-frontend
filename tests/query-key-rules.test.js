import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'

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

  it('rejects an inline key written with as const or satisfies', async () => {
    const diagnostics = await lintFixture('query-keys/inline-as-const.tsx')
    expect(
      diagnostics.filter((diagnostic) => diagnostic.code === 'query-keys(no-inline-query-key)')
    ).toHaveLength(2)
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

// Template code is what apps copy. Lint only sees `queryKey: [...]`, so also check the positional
// QueryClient key arguments (setQueryData(['x']), getQueryData(['x']), ...) in shipped files.
describe('query keys in template code', () => {
  it('builds every key from a factory outside *-queries.ts', async () => {
    const templates = path.resolve(import.meta.dirname, '../templates')
    const inlineKey = /queryKey:\s*\[|\.\w*Quer(y|ies)\w*\(\s*\[/
    const files = (await readdir(templates, { recursive: true })).filter(
      (file) => /\.tsx?$/.test(file) && !/-(queries|keys)\.ts$/.test(file)
    )
    const hits = []
    for (const file of files) {
      const lines = (await readFile(path.join(templates, file), 'utf8')).split('\n')
      lines.forEach((line, index) => {
        if (inlineKey.test(line)) hits.push(`${file}:${index + 1}`)
      })
    }
    expect(hits).toEqual([])
  })
})
