import path from 'node:path'
import { fileURLToPath } from 'node:url'

import fs from 'fs-extra'

const templatesDir = fileURLToPath(new URL('../templates/', import.meta.url))
const starterManifest = await fs.readJson(new URL('../package.json', import.meta.url))
export const routingOptions = [
  { value: 'tanstack-router', name: 'TanStack Router · file-based SPA' },
  { value: 'rr-fs-graphql-rq', name: 'React Router · file-based framework routes' },
  { value: 'rr-graphql-rq', name: 'React Router · explicit framework routes' },
  { value: 'basic-spa', name: 'React Router · basic SPA' },
]
export const uiOptions = [
  { value: 'mantine', name: 'Mantine' },
  { value: 'shadcn-tailwind', name: 'shadcn · Base UI + Tailwind' },
  { value: 'tailwind', name: 'Tailwind · basic' },
]

const packageManagers = ['pnpm', 'npm', 'yarn']
const renderModes = ['spa', 'ssr']

function listChoices(values) {
  return `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`
}

function checkChoice(label, value, values) {
  if (value !== undefined && !values.includes(value))
    throw new Error(`Unknown ${label} "${value}". Use ${listChoices(values)}.`)
}

// Checks only the values supplied, so the CLI can reject bad flags before prompting.
export function validateChoices({ routing, ui, renderMode, packageManager }) {
  checkChoice(
    'routing choice',
    routing,
    routingOptions.map((option) => option.value)
  )
  checkChoice(
    'UI choice',
    ui,
    uiOptions.map((option) => option.value)
  )
  checkChoice('rendering mode', renderMode, renderModes)
  checkChoice('package manager', packageManager, packageManagers)
  if (routing !== undefined && !routing.startsWith('rr-') && renderMode === 'ssr')
    throw new Error('SSR requires React Router framework mode')
}

export function existingDirectoryMessage(targetDir) {
  return `${targetDir} already exists. Choose another project name or remove it.`
}

// Oxfmt's package.json order; other keys follow alphabetically. tests/scaffold.test.js runs
// oxfmt --check on every combination, so a formatter change that disagrees fails there.
const manifestKeyOrder = [
  'name',
  'version',
  'private',
  'type',
  'scripts',
  'dependencies',
  'devDependencies',
  'lint-staged',
  'engines',
  'packageManager',
]

function sortManifest(manifest) {
  const rank = (key) => {
    const index = manifestKeyOrder.indexOf(key)
    return index === -1 ? manifestKeyOrder.length : index
  }
  const sorted = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
  )
  for (const key of ['dependencies', 'devDependencies']) {
    if (sorted[key])
      sorted[key] = Object.fromEntries(
        Object.entries(sorted[key]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      )
  }
  return sorted
}

// JSON as oxfmt prints it: two-space objects, and arrays of scalars on one line when they fit.
export function formatJson(value, printWidth = 100) {
  const text = JSON.stringify(value, null, 2)
  return `${text.replace(
    /^( *)(.*)\[\n((?:\1  [^\n[\]{}]*\n)+)\1\]/gm,
    (match, indent, prefix, body) => {
      const items = body
        .split('\n')
        .map((line) => line.trim().replace(/,$/, ''))
        .filter(Boolean)
      const line = `${indent}${prefix}[${items.join(', ')}]`
      return line.length <= printWidth ? line : match
    }
  )}\n`
}

export function validProjectName(name) {
  return typeof name === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(name) && name.length <= 214
}

function mergePackage(base, source) {
  const merged = { ...base, ...source }
  for (const key of ['dependencies', 'devDependencies', 'scripts']) {
    merged[key] = { ...base[key], ...source[key] }
  }
  return merged
}

async function copyLayer(source, target) {
  for (const entry of await fs.readdir(source, { withFileTypes: true })) {
    if (['package.json', 'node_modules', 'pnpm-lock.yaml', '.env.development'].includes(entry.name))
      continue
    const from = path.join(source, entry.name)
    const to = path.join(target, entry.name === 'gitignore' ? '.gitignore' : entry.name)
    if (entry.isDirectory()) {
      await fs.ensureDir(to)
      await copyLayer(from, to)
    } else if (entry.name === 'gitignore' && (await fs.pathExists(to))) {
      await fs.appendFile(to, `\n${await fs.readFile(from, 'utf8')}`)
    } else {
      await fs.copy(from, to)
    }
  }
}

// Adds the Tailwind Vite plugin in the order oxfmt keeps: the import sorted by module name, and
// the plugin first, on the plugins line or on its own line in a multi-line array.
export function addTailwindPlugin(config) {
  const tailwindImport = "import tailwindcss from '@tailwindcss/vite'\n"
  const lines = config.split('\n')
  const next = lines.findIndex((line) => {
    const specifier = line.match(/^import .* from '([^']+)'$/)?.[1]
    return specifier !== undefined && specifier > '@tailwindcss/vite'
  })
  const withImport =
    next === -1
      ? `${tailwindImport}${config}`
      : [...lines.slice(0, next), tailwindImport.trimEnd(), ...lines.slice(next)].join('\n')
  return withImport.includes('plugins: [\n')
    ? withImport.replace('plugins: [\n', 'plugins: [\n    tailwindcss(),\n')
    : withImport.replace('plugins: [', 'plugins: [tailwindcss(), ')
}

export async function scaffoldProject({
  targetDir,
  projectName,
  routing,
  ui,
  renderMode = 'spa',
  packageManager = 'pnpm',
}) {
  if (!validProjectName(projectName))
    throw new Error(
      'Use a lowercase project name containing letters, numbers, hyphens or underscores'
    )
  if (routing === undefined) throw new Error('Choose a routing setup')
  if (ui === undefined) throw new Error('Choose a UI framework')
  validateChoices({ routing, ui, renderMode, packageManager })

  // mkdir without recursive is the ownership boundary: never remove someone else's directory.
  try {
    await fs.mkdir(targetDir)
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(existingDirectoryMessage(targetDir))
    throw error
  }
  try {
    let manifest = {}
    for (const layer of ['base', `features/routing/${routing}`, `features/ui/${ui}`]) {
      const source = path.join(templatesDir, layer)
      await copyLayer(source, targetDir)
      manifest = mergePackage(manifest, await fs.readJson(path.join(source, 'package.json')))
    }
    manifest.name = projectName
    manifest.version = '0.0.1'
    manifest.private = true
    manifest.arsiStarter = {
      name: starterManifest.name,
      version: starterManifest.version,
      routing,
      ui,
      renderMode,
      packageManager,
    }
    manifest.scripts = Object.fromEntries(
      Object.entries(manifest.scripts).map(([name, command]) => [
        name,
        command.replaceAll('pnpm run ', `${packageManager} run `),
      ])
    )
    if (routing.startsWith('rr-')) {
      manifest.scripts.preview = 'vite preview --outDir build/client'
      if (renderMode === 'spa') delete manifest.scripts.start
    }
    if (packageManager === 'npm') delete manifest.packageManager
    if (packageManager === 'yarn') {
      manifest.packageManager = 'yarn@4.19.0'
      delete manifest.scripts.prepare
      manifest.scripts.postinstall = 'husky'
      // Yarn doesn't install peer dependencies (pnpm and npm do). @tanstack/eslint-plugin-query's
      // @typescript-eslint/utils requires eslint when Oxlint loads it, so list it here. Nothing
      // runs ESLint itself.
      manifest.devDependencies = Object.fromEntries(
        Object.entries({ ...manifest.devDependencies, eslint: '^10.17.0' }).sort(([a], [b]) =>
          a.localeCompare(b)
        )
      )
      await fs.writeFile(path.join(targetDir, '.yarnrc.yml'), 'nodeLinker: node-modules\n')
    }
    // Oxfmt prints package.json exactly like JSON.stringify (other JSON collapses short arrays).
    await fs.writeJson(path.join(targetDir, 'package.json'), sortManifest(manifest), { spaces: 2 })

    if (packageManager !== 'pnpm') {
      for (const file of ['ci.yml', 'e2e.yml']) {
        const workflowPath = path.join(targetDir, '.github/workflows', file)
        let workflow = await fs.readFile(workflowPath, 'utf8')
        // Pinned to a commit, so match the action by name only.
        workflow = workflow.replace(/^ {6}- uses: pnpm\/action-setup@.*\n/m, '')
        workflow = workflow.replaceAll('pnpm run ', `${packageManager} run `)
        workflow = workflow.replaceAll('pnpm exec ', packageManager === 'npm' ? 'npx ' : 'yarn ')
        workflow = workflow.replace('cache: pnpm', `cache: ${packageManager}`)
        workflow = workflow.replace(
          'pnpm install --frozen-lockfile',
          packageManager === 'npm' ? 'npm ci' : 'yarn install --immutable'
        )
        if (packageManager === 'yarn') {
          workflow = workflow.replace('          cache: yarn\n', '')
          workflow = workflow.replace(
            '      - run: yarn install',
            '      - run: corepack enable\n      - run: yarn install'
          )
        }
        await fs.writeFile(workflowPath, workflow)
      }
      const exec = packageManager === 'npm' ? 'npx ' : 'yarn '
      const dlx = packageManager === 'npm' ? 'npx ' : 'yarn dlx '
      for (const file of [
        'README.md',
        'AGENTS.md',
        'playwright.config.ts',
        '.vscode/settings.json',
      ]) {
        const documentPath = path.join(targetDir, file)
        const document = await fs.readFile(documentPath, 'utf8')
        await fs.writeFile(
          documentPath,
          document
            .replaceAll('pnpm install', `${packageManager} install`)
            .replaceAll('pnpm run ', `${packageManager} run `)
            .replaceAll('pnpm exec ', exec)
            .replaceAll('pnpm dlx ', dlx)
            .replace(
              /\bpnpm (?=(?:dev|build|typecheck|lint|format|test|codegen|check|preview|start)\b)/g,
              `${packageManager} run `
            )
        )
      }
    }

    if (routing.startsWith('rr-')) {
      await fs.writeFile(
        path.join(targetDir, 'react-router.config.ts'),
        `import type { Config } from '@react-router/dev/config'\n\nexport default {\n  ssr: ${renderMode === 'ssr'},\n} satisfies Config\n`
      )
    }
    if (ui !== 'mantine') {
      const configPath = path.join(targetDir, 'vite.config.ts')
      const config = await fs.readFile(configPath, 'utf8')
      await fs.writeFile(configPath, addTailwindPlugin(config))
      const formatPath = path.join(targetDir, '.oxfmtrc.json')
      const format = await fs.readJson(formatPath)
      format.sortTailwindcss = { functions: ['cn', 'cva'] }
      await fs.writeFile(formatPath, formatJson(format))
    }
    const runner = packageManager === 'npm' ? 'npx --no-install' : `${packageManager} exec`
    await fs.writeFile(path.join(targetDir, '.husky/pre-commit'), `${runner} lint-staged\n`)
    await fs.writeFile(
      path.join(targetDir, '.husky/commit-msg'),
      `${runner} commitlint --edit "$1"\n`
    )
    // Unit and component tests before a push; end-to-end tests stay manual (e2e.yml).
    await fs.writeFile(path.join(targetDir, '.husky/pre-push'), `${packageManager} run test\n`)
    return manifest
  } catch (error) {
    await fs.remove(targetDir)
    throw error
  }
}
