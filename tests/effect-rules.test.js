import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { execa } from 'execa'
import { afterAll, describe, expect, it } from 'vitest'

const root = path.resolve(import.meta.dirname, '..')
const tempDirs = []

afterAll(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

// Lints one fixture with the generated apps' own Oxlint config. Type-aware linting is turned off
// because these React rules don't need types, so the test runs without tsrs.
async function lintFixture(name) {
  const config = JSON.parse(
    await readFile(path.join(root, 'templates/base/.oxlintrc.json'), 'utf8')
  )
  delete config.$schema
  config.options = { ...config.options, typeAware: false }
  const dir = await mkdtemp(path.join(os.tmpdir(), 'effect-rules-'))
  tempDirs.push(dir)
  const configPath = path.join(dir, 'oxlintrc.json')
  await writeFile(configPath, JSON.stringify(config))
  const { stdout } = await execa(
    path.join(root, 'node_modules/.bin/oxlint'),
    ['-c', configPath, '--format=json', path.join('tests/fixtures/effects', name)],
    { cwd: root, reject: false }
  )
  return JSON.parse(stdout).diagnostics
}

describe('effect lint rules in generated apps', () => {
  it('rejects state derived in an effect', async () => {
    expect(await lintFixture('derived-state.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react(no-deriving-state-in-effects)', severity: 'error' })
    )
  })

  it('rejects a missing effect dependency', async () => {
    expect(await lintFixture('missing-dependency.tsx')).toContainEqual(
      expect.objectContaining({ code: 'react-hooks(exhaustive-deps)', severity: 'error' })
    )
  })

  it('accepts an effect that syncs with the browser', async () => {
    expect(await lintFixture('external-sync.tsx')).toEqual([])
  })
})
