import path from 'node:path'
import { setTimeout } from 'node:timers/promises'

import { execa } from 'execa'

const matrixDir = process.argv[2]
if (!matrixDir)
  throw new Error('Usage: node scripts/verify-browser.mjs <verified-matrix-directory>')
// One app per routing layer and React Router render mode, and every UI at least once.
const apps = [
  { name: 'tanstack-router-mantine-spa', ui: 'mantine', port: 4175 },
  { name: 'rr-fs-graphql-rq-shadcn-tailwind-ssr', ui: 'shadcn-tailwind', port: 4176, ssr: true },
  { name: 'basic-spa-tailwind-spa', ui: 'tailwind', port: 4177 },
  { name: 'rr-graphql-rq-mantine-ssr', ui: 'mantine', port: 4178, ssr: true },
  { name: 'rr-fs-graphql-rq-tailwind-spa', ui: 'tailwind', port: 4179, outDir: 'build/client' },
]
const servers = []
try {
  for (const app of apps) {
    const cwd = path.resolve(matrixDir, app.name)
    // Start Node directly so cleanup owns the actual server, not a package-manager shell.
    const args = app.ssr
      ? [path.join(cwd, 'node_modules/@react-router/serve/bin.cjs'), './build/server/index.js']
      : [
          path.join(cwd, 'node_modules/vite/bin/vite.js'),
          'preview',
          ...(app.outDir ? ['--outDir', app.outDir] : []),
          '--host',
          '127.0.0.1',
          '--port',
          String(app.port),
          '--strictPort',
        ]
    const server = execa(process.execPath, args, {
      cwd,
      env: { PORT: String(app.port), HOST: '127.0.0.1' },
      reject: false,
      forceKillAfterDelay: 3000,
    })
    servers.push(server)
    let ready = false
    for (let attempt = 0; attempt < 60; attempt++) {
      if (server.exitCode !== null && server.exitCode !== undefined) break
      try {
        const response = await fetch(`http://127.0.0.1:${app.port}`, {
          signal: AbortSignal.timeout(1000),
        })
        await response.body?.cancel()
        if (response.ok) {
          ready = true
          break
        }
      } catch {
        /* Wait for the server to bind its port. */
      }
      await setTimeout(250)
    }
    if (!ready) {
      server.kill()
      const result = await server
      throw new Error(`Server did not become ready: ${app.name}\n${result.stderr || result.stdout}`)
    }
  }
  await execa(
    process.execPath,
    ['scripts/ui-smoke.mjs', ...apps.map((app) => `${app.ui}=http://127.0.0.1:${app.port}`)],
    { stdio: 'inherit' }
  )
} finally {
  for (const server of servers) server.kill('SIGTERM')
  await Promise.all(servers)
}

// Each app's own Playwright suite (production build, fake API). Its config starts the server.
for (const app of apps) {
  const cwd = path.resolve(matrixDir, app.name)
  console.log(`Playwright: ${app.name}`)
  await execa(path.join(cwd, 'node_modules/.bin/playwright'), ['test', '--reporter=line'], {
    cwd,
    stdio: 'inherit',
  })
}
