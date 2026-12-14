import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import { afterEach, describe, expect, it } from 'vitest'

const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.url))
const roots = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function run(...args) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'arsi-cli-'))
  roots.push(root)
  const result = await execa(
    'node',
    [cli, 'demo', '--yes', '--skip-install', '--skip-git', '--skip-skills', ...args],
    { cwd: root, all: true }
  )
  return { output: result.all, targetDir: path.join(root, 'demo') }
}

describe('create-arsi-app', () => {
  it('pins Node in .node-version without Volta', async () => {
    const { output, targetDir } = await run()
    expect(await readFile(path.join(targetDir, '.node-version'), 'utf8')).toMatch(
      /^\d+\.\d+\.\d+\n$/
    )
    expect(output).not.toMatch(/volta/i)
  })

  // 3.0.x keeps accepting the flag so existing scripts don't break; 3.1 removes it.
  it('accepts --skip-volta as a deprecated no-op', async () => {
    const { output, targetDir } = await run('--skip-volta')
    expect(output).toContain(
      '--skip-volta is deprecated and ignored: generated apps pin Node in .node-version.'
    )
    expect(await readFile(path.join(targetDir, '.node-version'), 'utf8')).toMatch(
      /^\d+\.\d+\.\d+\n$/
    )
  })
})
