import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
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

  // No --yes: a prompt would wait on stdin, so reaching one fails these tests by timeout.
  async function runWithoutDefaults(root, ...args) {
    return execa('node', [cli, 'demo', '--skip-install', '--skip-git', ...args], {
      cwd: root,
      all: true,
      reject: false,
      timeout: 10_000,
      input: '',
    })
  }

  it.each([
    [
      '--ui',
      'bootstrap',
      'Unknown UI choice "bootstrap". Use mantine, shadcn-tailwind or tailwind.',
    ],
    [
      '--routing',
      'next',
      'Unknown routing choice "next". Use tanstack-router, rr-fs-graphql-rq, rr-graphql-rq or basic-spa.',
    ],
    ['--package-manager', 'bun', 'Unknown package manager "bun". Use pnpm, npm or yarn.'],
    ['--render-mode', 'edge', 'Unknown rendering mode "edge". Use spa or ssr.'],
  ])('rejects %s %s before any prompt', async (flag, value, message) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'arsi-cli-'))
    roots.push(root)
    const result = await runWithoutDefaults(root, flag, value)
    expect(result.timedOut).toBe(false)
    expect(result.exitCode).toBe(1)
    expect(result.all).toContain(message)
    expect(result.all).not.toContain('?')
  })

  it('reports an existing directory before any prompt', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'arsi-cli-'))
    roots.push(root)
    await mkdir(path.join(root, 'demo'))
    const result = await runWithoutDefaults(root)
    expect(result.timedOut).toBe(false)
    expect(result.exitCode).toBe(1)
    expect(result.all).toContain(
      `${path.join(root, 'demo')} already exists. Choose another project name or remove it.`
    )
    expect(result.all).not.toContain('?')
  })
})
