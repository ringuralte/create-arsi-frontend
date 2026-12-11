import { describe, expect, it } from 'vitest'

import { lintFixture } from './lint-fixture.js'

describe('effect lint rules in generated apps', () => {
  it('rejects state derived in an effect', async () => {
    expect(await lintFixture('effects/derived-state.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react(no-deriving-state-in-effects)', severity: 'error' })
    )
  })

  it('rejects a missing effect dependency', async () => {
    expect(await lintFixture('effects/missing-dependency.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react-hooks(exhaustive-deps)', severity: 'error' })
    )
  })

  it('accepts an effect that syncs with the browser', async () => {
    expect(await lintFixture('effects/external-sync.tsx')).toEqual([])
  })
})
