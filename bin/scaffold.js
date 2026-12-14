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
  if (!routingOptions.some((option) => option.value === routing))
    throw new Error('Unknown routing choice')
  if (!uiOptions.some((option) => option.value === ui)) throw new Error('Unknown UI choice')
  if (!['spa', 'ssr'].includes(renderMode)) throw new Error('Unknown rendering mode')
  if (!routing.startsWith('rr-') && renderMode === 'ssr')
    throw new Error('SSR requires React Router framework mode')
  if (!['pnpm', 'npm', 'yarn'].includes(packageManager)) throw new Error('Unknown package manager')

  // mkdir without recursive is the ownership boundary: never remove someone else's directory.
  await fs.mkdir(targetDir)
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
    await fs.writeJson(path.join(targetDir, 'package.json'), manifest, { spaces: 2 })

    if (packageManager !== 'pnpm') {
      for (const file of ['ci.yml', 'e2e.yml']) {
        const workflowPath = path.join(targetDir, '.github/workflows', file)
        let workflow = await fs.readFile(workflowPath, 'utf8')
        workflow = workflow.replace('      - uses: pnpm/action-setup@v6\n', '')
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
      for (const file of ['README.md', 'AGENTS.md']) {
        const documentPath = path.join(targetDir, file)
        const document = await fs.readFile(documentPath, 'utf8')
        await fs.writeFile(
          documentPath,
          document
            .replaceAll('pnpm install', `${packageManager} install`)
            .replaceAll('pnpm run ', `${packageManager} run `)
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
      await fs.writeFile(
        configPath,
        `import tailwindcss from '@tailwindcss/vite'\n${config.replace('plugins: [', 'plugins: [\n    tailwindcss(),')}`
      )
      const formatPath = path.join(targetDir, '.oxfmtrc.json')
      const format = await fs.readJson(formatPath)
      format.sortTailwindcss = { functions: ['cn', 'cva'] }
      await fs.writeJson(formatPath, format, { spaces: 2 })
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
