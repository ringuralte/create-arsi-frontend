import os from 'node:os'
import path from 'node:path'

import { execa } from 'execa'
import fs from 'fs-extra'

import { scaffoldProject, routingOptions, uiOptions } from '../bin/scaffold.js'

const args = process.argv.slice(2)
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const packageManager = value('--package-manager') || 'pnpm'
if (!['pnpm', 'npm', 'yarn'].includes(packageManager)) throw new Error('Unknown package manager')
if (args.includes('--offline') && packageManager !== 'pnpm') {
  throw new Error('--offline is supported only with pnpm')
}
const DEV_ONLY_PACKAGES = ['@tanstack/react-query-devtools']
const root = value('--output') || (await fs.mkdtemp(path.join(os.tmpdir(), 'arsi-matrix-')))
await fs.ensureDir(root)
const results = []
console.log(`Verifying generated apps in ${root}`)

for (const { value: routing } of routingOptions) {
  if (value('--routing') && value('--routing') !== routing) continue
  for (const { value: ui } of uiOptions) {
    if (value('--ui') && value('--ui') !== ui) continue
    for (const renderMode of routing.startsWith('rr-') ? ['spa', 'ssr'] : ['spa']) {
      const name = `${routing}-${ui}-${renderMode}`
      const targetDir = path.join(root, name)
      const logPath = path.join(root, `${name}.log`)
      try {
        await scaffoldProject({
          targetDir,
          projectName: name,
          routing,
          ui,
          renderMode,
          packageManager,
        })
        const commands = [
          ['install', ...(args.includes('--offline') ? ['--offline'] : [])],
          // A --skip-install scaffold is committed as generated, so it must already be formatted.
          ['run', 'format:check'],
          // Check the committed operation artifacts before codegen can repair them.
          ['run', 'build'],
          ['run', 'codegen'],
          ['run', 'format'],
          packageManager === 'npm'
            ? ['ci']
            : [
                'install',
                packageManager === 'yarn' ? '--immutable' : '--frozen-lockfile',
                ...(args.includes('--offline') ? ['--offline'] : []),
              ],
          ['run', 'format:check'],
          ['run', 'lint'],
          ['run', 'test:coverage'],
          ['run', 'build'],
        ]
        for (const [index, command] of commands.entries()) {
          await fs.appendFile(logPath, `\n$ ${packageManager} ${command.join(' ')}\n`)
          const output = await execa(packageManager, command, {
            cwd: targetDir,
            // Yarn 4 makes every install immutable when CI is set, so the first install of a
            // fresh app could not create its lockfile. The later `--immutable` install still checks it.
            env: { HUSKY: '0', ...(index === 0 && { YARN_ENABLE_IMMUTABLE_INSTALLS: 'false' }) },
            all: true,
          })
          await fs.appendFile(logPath, `${output.all}\n`)
        }
        // Dev-only packages are devDependencies: a production server installed without them
        // must not import them, and browsers should not download them.
        const leaked = await filesMentioning(targetDir, ['dist', 'build'], DEV_ONLY_PACKAGES)
        if (leaked.length) {
          throw new Error(`Production build references dev-only code: ${leaked.join(', ')}`)
        }
        results.push({ name, status: 'passed', targetDir, logPath })
        console.log(`PASS ${name}`)
      } catch (error) {
        await fs.appendFile(logPath, `${error.all || error.stack}\n`)
        results.push({ name, status: 'failed', targetDir, logPath })
        console.error(`FAIL ${name}: ${error.shortMessage || error.message}\nSee ${logPath}`)
      }
      await fs.writeJson(path.join(root, 'results.json'), results, { spaces: 2 })
    }
  }
}

if (!results.length) throw new Error('No combinations matched the supplied filters')
console.log(
  `${results.filter((result) => result.status === 'passed').length}/${results.length} combinations passed`
)
if (results.some((result) => result.status !== 'passed')) process.exitCode = 1

async function filesMentioning(appDir, outputDirs, needles) {
  const found = []
  for (const outputDir of outputDirs) {
    const dir = path.join(appDir, outputDir)
    if (!(await fs.pathExists(dir))) continue
    for (const entry of await fs.readdir(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(js|mjs|cjs)$/.test(entry.name)) continue
      const file = path.join(entry.parentPath, entry.name)
      const text = await fs.readFile(file, 'utf8')
      if (needles.some((needle) => text.includes(needle))) found.push(path.relative(appDir, file))
    }
  }
  return found
}
