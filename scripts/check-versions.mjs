// Lists manifest ranges that are behind npm `latest`, with each release's age, so a patch cycle
// starts from one report. Releases younger than a day are flagged: pnpm's minimumReleaseAge skips
// them, so template ranges must not require them yet (docs/stack.md). It also reports the exact
// `package@x.y.z` pins in agent tooling (skills runner, MCP servers, TanStack Intent), which run
// outside any lockfile.
import { execFile } from 'node:child_process'
import { glob, readFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const HOUR_MS = 3_600_000
const MIN_AGE_HOURS = 24
const CONCURRENCY = 8

function majorKey(version) {
  const [major, minor] = version.split(/[.-]/)
  return major === '0' ? `0.${minor}` : major
}

function compareText(a, b) {
  if (a < b) return -1
  return a > b ? 1 : 0
}

export function findOutdated(manifests, registry, now) {
  const rows = []
  for (const { file, dependencies } of manifests) {
    for (const [name, range] of Object.entries(dependencies)) {
      const info = registry[name]
      if (!info) continue
      const current = range.replace(/^[\^~]/, '')
      if (current === info.latest) continue
      const ageHours = Math.floor((now.getTime() - new Date(info.published).getTime()) / HOUR_MS)
      rows.push({
        name,
        range,
        latest: info.latest,
        file,
        ageHours,
        tooNew: ageHours < MIN_AGE_HOURS,
        major: majorKey(current) !== majorKey(info.latest),
      })
    }
  }
  return rows.sort((a, b) => compareText(a.name, b.name) || compareText(a.file, b.file))
}

const PINNED_TOOL_FILES = [
  'bin/agent-skills.js',
  '.mcp.json',
  'README.md',
  'docs/stack.md',
  'templates/base/AGENTS.md',
  'templates/**/.mcp.json',
  'templates/**/.codex/config.toml',
]
const PIN_PATTERN =
  /(?<![\w/@.-])((?:@[a-z0-9-]+\/)?[a-z0-9][\w.-]*)@(\d+\.\d+\.\d+(?:-[\w.]+)?)\b/g

export function findPinnedTools(file, text) {
  const dependencies = {}
  for (const [, name, version] of text.matchAll(PIN_PATTERN)) dependencies[name] = version
  return { file, dependencies }
}

async function readPinnedTools() {
  const files = new Set()
  for (const pattern of PINNED_TOOL_FILES) {
    for await (const file of glob(pattern)) files.add(file)
  }
  const pins = await Promise.all(
    [...files].sort().map(async (file) => findPinnedTools(file, await readFile(file, 'utf8')))
  )
  return pins.filter(({ dependencies }) => Object.keys(dependencies).length)
}

async function readManifests() {
  const files = ['package.json']
  for await (const file of glob('templates/**/package.json')) files.push(file)
  return Promise.all(
    files.sort().map(async (file) => {
      const manifest = JSON.parse(await readFile(file, 'utf8'))
      return { file, dependencies: { ...manifest.dependencies, ...manifest.devDependencies } }
    })
  )
}

async function fetchRegistry(names) {
  const run = promisify(execFile)
  const registry = {}
  const queue = [...names]
  async function worker() {
    for (let name = queue.shift(); name; name = queue.shift()) {
      try {
        const { stdout } = await run('npm', ['view', name, 'dist-tags.latest', 'time', '--json'], {
          maxBuffer: 16 * 1024 * 1024,
        })
        const data = JSON.parse(stdout)
        const latest = data['dist-tags.latest']
        registry[name] = { latest, published: data.time[latest] }
      } catch (error) {
        console.error(`skipped ${name}: ${error.message.split('\n')[0]}`)
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  return registry
}

function printRows(rows) {
  const widths = { name: 0, range: 0, latest: 0 }
  for (const row of rows) {
    for (const key of Object.keys(widths)) widths[key] = Math.max(widths[key], row[key].length)
  }
  for (const row of rows) {
    const flags = [row.major && 'MAJOR', row.tooNew && 'TOO NEW'].filter(Boolean).join(' ')
    console.log(
      [
        row.name.padEnd(widths.name),
        row.range.padEnd(widths.range),
        '->',
        row.latest.padEnd(widths.latest),
        `${row.ageHours}h`.padStart(6),
        flags.padEnd(13),
        row.file,
      ].join('  ')
    )
  }
  const tooNew = rows.filter((row) => row.tooNew).length
  console.log(
    `\n${rows.length} ranges behind npm latest; ${tooNew} need to wait for the one-day delay.`
  )
}

if (import.meta.main) {
  const manifests = [...(await readManifests()), ...(await readPinnedTools())]
  const names = [...new Set(manifests.flatMap(({ dependencies }) => Object.keys(dependencies)))]
  printRows(findOutdated(manifests, await fetchRegistry(names.sort()), new Date()))
}
