import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import { afterAll } from 'vitest'

const root = path.resolve(import.meta.dirname, '..')
const base = path.join(root, 'templates/base')
const tempDirs = []

afterAll(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

// Oxlint resolves jsPlugins relative to the config file, which here lives in a temp dir.
function resolvePlugin(entry) {
  const specifier = typeof entry === 'string' ? entry : entry.specifier
  const resolved = specifier.startsWith('.')
    ? path.join(base, specifier)
    : fileURLToPath(import.meta.resolve(specifier))
  return typeof entry === 'string' ? resolved : { ...entry, specifier: resolved }
}

// Lints one fixture (a path under tests/fixtures) with the generated apps' own Oxlint config.
// Type-aware linting is off: the rules under test don't need types, so tsrs isn't required.
export async function lintFixture(fixture) {
  const config = JSON.parse(await readFile(path.join(base, '.oxlintrc.json'), 'utf8'))
  delete config.$schema
  config.options = { ...config.options, typeAware: false }
  if (config.jsPlugins) config.jsPlugins = config.jsPlugins.map(resolvePlugin)
  const dir = await mkdtemp(path.join(os.tmpdir(), 'lint-fixture-'))
  tempDirs.push(dir)
  const configPath = path.join(dir, 'oxlintrc.json')
  await writeFile(configPath, JSON.stringify(config))
  const { stdout } = await execa(
    path.join(root, 'node_modules/.bin/oxlint'),
    ['-c', configPath, '--format=json', path.join('tests/fixtures', fixture)],
    { cwd: root, reject: false }
  )
  return JSON.parse(stdout).diagnostics
}
