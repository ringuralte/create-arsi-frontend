import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'
import { afterEach, describe, expect, it } from 'vitest'

import { scaffoldProject } from '../bin/scaffold.js'

const oxfmt = fileURLToPath(new URL('../node_modules/.bin/oxfmt', import.meta.url))
const baseTemplate = fileURLToPath(new URL('../templates/base/', import.meta.url))
const roots = []
async function destination() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'arsi-test-'))
  roots.push(root)
  return path.join(root, 'demo')
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

describe('generated applications', () => {
  for (const routing of ['basic-spa', 'rr-graphql-rq', 'rr-fs-graphql-rq', 'tanstack-router']) {
    for (const ui of ['mantine', 'shadcn-tailwind', 'tailwind']) {
      it(`composes ${routing} with ${ui} without leaking another UI or router`, async () => {
        const targetDir = await destination()
        await scaffoldProject({ targetDir, projectName: 'demo', routing, ui, renderMode: 'spa' })
        const pkg = JSON.parse(await readFile(path.join(targetDir, 'package.json'), 'utf8'))
        const packages = { ...pkg.dependencies, ...pkg.devDependencies }
        expect(pkg.name).toBe('demo')
        expect(pkg.private).toBe(true)
        expect(packages.oxlint).toBeDefined()
        expect(packages.tsrs).toBeDefined()
        expect(packages['oxlint-tsgolint']).toBeUndefined()
        expect(packages.oxfmt).toBeDefined()
        expect(packages.typescript).toMatch(/7\./)
        expect(packages['@tanstack/eslint-plugin-query']).toBeDefined()
        // The TanStack Query rules run through Oxlint jsPlugins; ESLint itself is never configured.
        expect(
          Object.keys(packages).filter(
            (name) =>
              name !== '@tanstack/eslint-plugin-query' &&
              /eslint|prettier|antfu|radix|apollo-client|@apollo\/client/.test(name)
          )
        ).toEqual([])
        expect(Boolean(packages['@mantine/core'])).toBe(ui === 'mantine')
        expect(Boolean(packages['@base-ui/react'])).toBe(ui === 'shadcn-tailwind')
        expect(Boolean(packages['react-router'])).toBe(routing !== 'tanstack-router')
        expect(Boolean(packages['@tanstack/react-router'])).toBe(routing === 'tanstack-router')
        expect(Boolean(packages['@react-router/dev'])).toBe(routing.startsWith('rr-'))
        // TanStack Router has typed search params; only React Router layers need nuqs.
        expect(Boolean(packages.nuqs)).toBe(routing !== 'tanstack-router')
        const filters = await readFile(
          path.join(targetDir, 'app/hooks/use-project-filters.ts'),
          'utf8'
        )
        expect(filters.includes('getRouteApi')).toBe(routing === 'tanstack-router')
        expect(pkg.scripts.typecheck.includes('react-router')).toBe(routing.startsWith('rr-'))
        expect(
          await readFile(path.join(targetDir, 'app/components/app-providers.tsx'), 'utf8')
        ).toContain('AppProviders')
        expect(
          await readFile(path.join(targetDir, 'app/components/starter-screen.tsx'), 'utf8')
        ).toContain('StarterScreen')
        expect(await readFile(path.join(targetDir, 'app/lib/graphql-client.ts'), 'utf8')).toContain(
          'graphqlRequest'
        )
        // Component tests: base owns setup and the MSW server, routing owns the router stub
        // and UI owns the test providers that `app/test/index.ts` and setup import.
        const render = await readFile(path.join(targetDir, 'app/test/render.tsx'), 'utf8')
        expect(render).toContain('export function renderWithProviders')
        expect(render.includes('createRoutesStub')).toBe(routing !== 'tanstack-router')
        expect(render.includes('createMemoryHistory')).toBe(routing === 'tanstack-router')
        const providers = await readFile(
          path.join(targetDir, 'app/test/test-providers.tsx'),
          'utf8'
        )
        expect(providers).toContain('export function TestProviders')
        expect(providers).toContain('export function resetUiState')
        expect(providers.includes('env="test"')).toBe(ui === 'mantine')
        // MSW fakes the network (typed handlers); stubFetch is gone.
        const testKit = await readdir(path.join(targetDir, 'app/test'))
        expect(testKit).toEqual(
          expect.arrayContaining([
            'index.ts',
            'setup.ts',
            'msw-setup.ts',
            'server.ts',
            'handlers.ts',
            'responses.ts',
            'query-client.ts',
          ])
        )
        expect(testKit).not.toContain('fetch.ts')
        expect(packages.msw).toBeDefined()
        expect(packages.jsdom).toBeDefined()
        expect(await readdir(path.join(targetDir, 'e2e'))).toEqual(
          expect.arrayContaining(['fixtures.ts', 'fake-api.ts', 'home.spec.ts'])
        )
        expect(pkg.scripts['test:e2e']).toContain('playwright test')
        // Coverage is report only: the CI log shows it, no threshold fails a build.
        expect(pkg.scripts['test:coverage']).toBe('vitest run --coverage')
        expect(packages['@vitest/coverage-v8']).toBe(packages.vitest)
        const vitestConfig = await readFile(path.join(targetDir, 'vitest.config.ts'), 'utf8')
        expect(vitestConfig).toContain("provider: 'v8'")
        expect(vitestConfig).not.toContain('thresholds')
        // GitHub Free minutes are shared across repos: CI runs on the long-lived branches and
        // PRs, skips docs-only changes and cancels superseded runs. E2E runs only by hand.
        const workflows = path.join(targetDir, '.github/workflows')
        const ci = await readFile(path.join(workflows, 'ci.yml'), 'utf8')
        expect(ci).toContain('pnpm run test:coverage')
        expect(ci).toContain('branches: [dev, main, master, staging, production]')
        expect(ci.match(/paths-ignore: \['\*\*\/\*\.md', 'docs\/\*\*'\]/g)).toHaveLength(2)
        expect(ci).toContain('cancel-in-progress: true')
        // One Node pin for mise, fnm, CI and servers: .node-version, equal to engines' minimum.
        const nodeVersion = await readFile(path.join(targetDir, '.node-version'), 'utf8')
        expect(nodeVersion).toMatch(/^\d+\.\d+\.\d+\n$/)
        expect(pkg.engines.node).toBe(`>=${nodeVersion.trim()}`)
        expect(pkg.volta).toBeUndefined()
        const e2e = await readFile(path.join(workflows, 'e2e.yml'), 'utf8')
        expect(e2e).toMatch(/^on:\n {2}workflow_dispatch:\n\n/m)
        expect(e2e).not.toMatch(/^ {2}(push|pull_request|schedule):/m)
        expect(e2e).toContain('pnpm exec playwright install --with-deps chromium')
        expect(e2e).toContain('pnpm run test:e2e')
        expect(e2e).toContain('path: playwright-report/')
        for (const workflow of [ci, e2e]) {
          expect(workflow).toContain('node-version-file: .node-version')
          expect(workflow).not.toMatch(/node-version: '/)
          // Read-only token, not left in .git/config, and the third-party action on a commit.
          expect(workflow).toMatch(/^permissions:\n {2}contents: read\n/m)
          expect(workflow).toContain('persist-credentials: false')
          expect(workflow).toMatch(/- uses: pnpm\/action-setup@[0-9a-f]{40} # v\d+\.\d+\.\d+\n/)
        }
        expect(await readFile(path.join(targetDir, '.husky/pre-push'), 'utf8')).toBe(
          'pnpm run test\n'
        )
        const tsconfig = JSON.parse(await readFile(path.join(targetDir, 'tsconfig.json'), 'utf8'))
        expect(tsconfig.include).toEqual(expect.arrayContaining(['e2e', 'playwright.config.ts']))
        expect(packages['@testing-library/react']).toBeDefined()
        const files = await readdir(targetDir)
        expect(files).toContain('.oxlintrc.json')
        // Vendored agent skills ship example code that must not fail the app's lint or format
        // checks; .claude/skills symlinks expose the same files under a second path.
        for (const config of ['.oxlintrc.json', '.oxfmtrc.json']) {
          const { ignorePatterns } = JSON.parse(
            await readFile(path.join(targetDir, config), 'utf8')
          )
          expect(ignorePatterns).toEqual(expect.arrayContaining(['.agents/**', '.claude/**']))
        }
        // Generated shadcn components break a few React and a11y rules; they are vendored code.
        const { overrides, jsPlugins } = JSON.parse(
          await readFile(path.join(targetDir, '.oxlintrc.json'), 'utf8')
        )
        // Each local jsPlugins entry must ship with the app, or lint fails to start.
        for (const plugin of jsPlugins.filter((entry) => entry.startsWith('.'))) {
          await expect(access(path.join(targetDir, plugin))).resolves.toBeUndefined()
        }
        expect(overrides).toContainEqual(
          expect.objectContaining({ files: expect.arrayContaining(['app/components/ui/**']) })
        )
        expect(files.some((file) => file.endsWith('.temp'))).toBe(false)
        expect(files).not.toContain('eslint.config.js')
        expect(files).not.toContain('.env.development')
        // Agent tooling: one AGENTS.md for every agent, Claude importing it, the oxc hook,
        // the TanStack Intent allowlist, and MCP servers only for the UI that provides one.
        expect(files).toEqual(expect.arrayContaining(['AGENTS.md', 'CLAUDE.md', '.claude']))
        expect(await readFile(path.join(targetDir, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n')
        const agents = await readFile(path.join(targetDir, 'AGENTS.md'), 'utf8')
        expect(agents).toContain('## Project')
        expect(agents).toContain('## Effects')
        expect(agents).toContain('replace this section')
        expect(agents).toContain('<!-- intent-skills:start -->')
        expect(agents).toContain('oxlint --deny-warnings --format=agent')
        expect(pkg.intent).toEqual({ skills: ['@tanstack/*'] })
        const hook = JSON.parse(
          await readFile(path.join(targetDir, '.claude/settings.json'), 'utf8')
        )
        const hookCommand = hook.hooks.PostToolUse[0].hooks[0].command
        // The hook runs on every edit: never download a tool, never read a path as a flag.
        expect(hookCommand).toContain(
          'npx --no-install oxlint --fix --no-error-on-unmatched-pattern -- "$file"'
        )
        expect(hookCommand).toContain(
          'npx --no-install oxfmt --no-error-on-unmatched-pattern -- "$file"'
        )
        expect(hookCommand.match(/npx /g)).toHaveLength(2)
        const mcpServer = { mantine: 'mantine', 'shadcn-tailwind': 'shadcn' }[ui]
        expect(files.includes('.mcp.json')).toBe(Boolean(mcpServer))
        expect(files.includes('.codex')).toBe(Boolean(mcpServer))
        if (mcpServer) {
          const mcp = JSON.parse(await readFile(path.join(targetDir, '.mcp.json'), 'utf8'))
          expect(Object.keys(mcp.mcpServers)).toEqual([mcpServer])
          const codex = await readFile(path.join(targetDir, '.codex/config.toml'), 'utf8')
          expect(codex).toContain(`[mcp_servers.${mcpServer}]`)
          // MCP servers run every session, so they come from the app's exact devDependency,
          // through the lockfile, never a fresh npx download.
          const mcpPackage = { mantine: '@mantine/mcp-server', 'shadcn-tailwind': 'shadcn' }[ui]
          const { args } = mcp.mcpServers[mcpServer]
          expect(args.slice(0, 2)).toEqual(['--no-install', mcpPackage])
          expect(codex).toContain(`args = ["--no-install", "${mcpPackage}"`)
          expect(pkg.devDependencies[mcpPackage]).toMatch(/^\d+\.\d+\.\d+$/)
        }
        expect(agents).not.toContain('@latest')
        const gitignore = await readFile(path.join(targetDir, '.gitignore'), 'utf8')
        expect(gitignore).not.toMatch(/kilocode|aider/)
        expect(gitignore).toContain('.claude/settings.local.json')
        await expect(access(path.join(targetDir, '.agents'))).rejects.toThrow()
        // The editor must be wired to oxc, never to the ESLint extension: a stale
        // eslint.validate block makes the extension warn on every file it opens.
        expect(await readdir(path.join(targetDir, '.vscode'))).toEqual(
          expect.arrayContaining(['extensions.json', 'settings.json'])
        )
        const settings = await readFile(path.join(targetDir, '.vscode/settings.json'), 'utf8')
        expect(settings).not.toContain('eslint.validate')
        expect(settings).not.toContain('source.fixAll.eslint')
        expect(settings).toContain('"eslint.enable": false')
        expect(settings).toContain('source.fixAll.oxc')
        expect(settings).toContain('oxc.oxc-vscode')
      })
    }
  }

  it('does not overwrite an existing directory', async () => {
    const targetDir = path.dirname(await destination())
    await writeFile(path.join(targetDir, 'keep.txt'), 'keep me')
    await expect(
      scaffoldProject({ targetDir, projectName: 'demo', routing: 'basic-spa', ui: 'mantine' })
    ).rejects.toThrow(`${targetDir} already exists. Choose another project name or remove it.`)
    expect(await readFile(path.join(targetDir, 'keep.txt'), 'utf8')).toBe('keep me')
  })

  it.each([
    { routing: '../base', ui: 'mantine', projectName: 'demo' },
    { routing: 'basic-spa', ui: '../base', projectName: 'demo' },
    { routing: 'basic-spa', ui: 'mantine', projectName: '../../escape' },
    { routing: 'rr-graphql-rq', ui: 'mantine', projectName: 'demo', renderMode: 'unknown' },
  ])('rejects invalid choices before creating files: %j', async (options) => {
    const targetDir = await destination()
    await expect(scaffoldProject({ targetDir, ...options })).rejects.toThrow()
    expect(await readdir(path.dirname(targetDir))).toEqual([])
  })

  it('creates explicit SSR and SPA React Router configurations', async () => {
    for (const renderMode of ['ssr', 'spa']) {
      const targetDir = await destination()
      await scaffoldProject({
        targetDir,
        projectName: 'demo',
        routing: 'rr-graphql-rq',
        ui: 'mantine',
        renderMode,
      })
      const config = await readFile(path.join(targetDir, 'react-router.config.ts'), 'utf8')
      expect(config).toContain(`ssr: ${renderMode === 'ssr'}`)
      const pkg = JSON.parse(await readFile(path.join(targetDir, 'package.json'), 'utf8'))
      expect(pkg.arsiStarter).toMatchObject({
        name: 'create-arsi-frontend',
        routing: 'rr-graphql-rq',
        ui: 'mantine',
        renderMode,
        packageManager: 'pnpm',
      })
      if (renderMode === 'spa') expect(pkg.scripts.start).toBeUndefined()
      else expect(pkg.scripts.start).toBe('react-router-serve ./build/server/index.js')
      expect(await readFile(path.join(targetDir, '.github/workflows/ci.yml'), 'utf8')).toContain(
        'pnpm install --frozen-lockfile'
      )
    }
  })

  it.each(['npm', 'yarn'])(
    'uses %s for composed build and quality commands',
    async (packageManager) => {
      const targetDir = await destination()
      const pkg = await scaffoldProject({
        targetDir,
        projectName: 'demo',
        routing: 'rr-graphql-rq',
        ui: 'mantine',
        packageManager,
      })
      expect(pkg.scripts.build).toContain(`${packageManager} run typecheck`)
      expect(pkg.scripts.check).toContain(`${packageManager} run lint`)
      expect(Object.values(pkg.scripts).some((command) => command.includes('pnpm '))).toBe(false)
      if (packageManager === 'npm') expect(pkg.packageManager).toBeUndefined()
      else expect(pkg.packageManager).toMatch(/^yarn@4\./)
      // Yarn doesn't install peer dependencies; @tanstack/eslint-plugin-query's
      // @typescript-eslint/utils requires eslint at load time, so Yarn apps list it.
      expect(Boolean(pkg.devDependencies.eslint)).toBe(packageManager === 'yarn')
      for (const file of [
        '.github/workflows/ci.yml',
        '.github/workflows/e2e.yml',
        '.husky/pre-push',
        '.husky/pre-commit',
        '.husky/commit-msg',
      ]) {
        expect(await readFile(path.join(targetDir, file), 'utf8')).not.toContain('pnpm')
      }
      for (const file of [
        'AGENTS.md',
        'README.md',
        'playwright.config.ts',
        '.vscode/settings.json',
      ]) {
        expect(await readFile(path.join(targetDir, file), 'utf8')).not.toMatch(/\bpnpm /)
      }
      const agents = await readFile(path.join(targetDir, 'AGENTS.md'), 'utf8')
      expect(agents).toContain(
        `${packageManager === 'npm' ? 'npx' : 'yarn'} playwright install chromium`
      )
      for (const file of ['.github/workflows/ci.yml', '.github/workflows/e2e.yml']) {
        const workflow = await readFile(path.join(targetDir, file), 'utf8')
        expect(workflow).toContain('node-version-file: .node-version')
        expect(workflow).not.toContain('action-setup')
        expect(workflow).toContain('persist-credentials: false')
      }
      const e2e = await readFile(path.join(targetDir, '.github/workflows/e2e.yml'), 'utf8')
      expect(e2e).toContain(`${packageManager} run test:e2e`)
      expect(e2e).toContain(
        `${packageManager === 'npm' ? 'npx' : 'yarn'} playwright install --with-deps chromium`
      )
      expect(await readFile(path.join(targetDir, '.husky/pre-push'), 'utf8')).toBe(
        `${packageManager} run test\n`
      )
    }
  )
})

describe('scaffold output', () => {
  it('commits the editor settings of a basic SPA', async () => {
    const targetDir = await destination()
    await scaffoldProject({ targetDir, projectName: 'demo', routing: 'basic-spa', ui: 'tailwind' })
    await execa('git', ['init', '-q'], { cwd: targetDir })
    const ignored = await execa('git', ['check-ignore', '.vscode/settings.json'], {
      cwd: targetDir,
      reject: false,
    })
    expect(ignored.exitCode).toBe(1)
  })

  // The CLI rewrites these hooks for each package manager; the base copies must match the pnpm
  // output so a template read on its own shows what an app gets.
  it('ships base git hooks identical to the pnpm output', async () => {
    const targetDir = await destination()
    await scaffoldProject({ targetDir, projectName: 'demo', routing: 'basic-spa', ui: 'tailwind' })
    for (const hook of ['pre-commit', 'commit-msg', 'pre-push']) {
      expect(await readFile(path.join(targetDir, '.husky', hook), 'utf8')).toBe(
        await readFile(path.join(baseTemplate, '.husky', hook), 'utf8')
      )
    }
    expect(await readFile(path.join(targetDir, '.husky/commit-msg'), 'utf8')).toBe(
      'pnpm exec commitlint --edit "$1"\n'
    )
  })

  // Without an install the CLI never runs `format`, so the files must already pass CI's
  // format:check. Every combination differs in vite.config.ts, package.json and overlays.
  const combinations = []
  for (const routing of ['basic-spa', 'rr-graphql-rq', 'rr-fs-graphql-rq', 'tanstack-router']) {
    for (const ui of ['mantine', 'shadcn-tailwind', 'tailwind']) {
      combinations.push({ routing, ui, renderMode: 'spa', packageManager: 'pnpm' })
    }
  }
  combinations.push(
    {
      routing: 'rr-fs-graphql-rq',
      ui: 'shadcn-tailwind',
      renderMode: 'ssr',
      packageManager: 'pnpm',
    },
    { routing: 'rr-graphql-rq', ui: 'mantine', renderMode: 'spa', packageManager: 'npm' },
    { routing: 'tanstack-router', ui: 'tailwind', renderMode: 'spa', packageManager: 'yarn' }
  )
  it.each(combinations)('passes format:check without an install: %j', async (options) => {
    const targetDir = await destination()
    await scaffoldProject({ targetDir, projectName: 'demo', ...options })
    const result = await execa(oxfmt, ['--check'], { cwd: targetDir, reject: false, all: true })
    expect(result.all).toContain('All matched files use the correct format')
  })
})
