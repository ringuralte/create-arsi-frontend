import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'

import { execa } from 'execa'
import fs from 'fs-extra'

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'arsi-package-'))
console.log(`Verifying packed CLI in ${root}`)
const { stdout } = await execa('npm', [
  'pack',
  '--json',
  '--ignore-scripts',
  '--pack-destination',
  root,
])
const [packed] = JSON.parse(stdout)
const runner = path.join(root, 'runner')
await fs.ensureDir(runner)
await fs.writeJson(path.join(runner, 'package.json'), { name: 'packed-cli-check', private: true })
await execa('pnpm', ['add', path.join(root, packed.filename), '--ignore-scripts'], {
  cwd: runner,
  stdio: 'inherit',
})
const cli = path.join(runner, 'node_modules/create-arsi-frontend/bin/cli.js')
const args = [
  'packed-app',
  '--yes',
  '--skip-skills',
  '--skip-git',
  '--routing',
  'tanstack-router',
  '--ui',
  'mantine',
]
await execa(process.execPath, [cli, ...args], { cwd: root, env: { HUSKY: '0' }, stdio: 'inherit' })
const app = path.join(root, 'packed-app')
const manifest = await fs.readJson(path.join(app, 'package.json'))
assert.equal(manifest.arsiStarter.version, packed.version)
await fs.access(path.join(app, '.github/workflows/ci.yml'))
await fs.access(path.join(app, '.codex/config.toml'))
for (const command of ['check', 'test', 'build']) {
  await execa('pnpm', ['run', command], { cwd: app, stdio: 'inherit' })
}
const rejected = await execa(process.execPath, [cli, ...args, '--skip-install'], {
  cwd: root,
  reject: false,
})
assert.notEqual(rejected.exitCode, 0, 'Existing targets must be rejected')
assert.deepEqual(await fs.readJson(path.join(app, 'package.json')), manifest)
console.log(`Packed CLI verified: ${packed.filename}`)
