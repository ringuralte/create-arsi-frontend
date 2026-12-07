import { existsSync, readFileSync } from 'node:fs'

import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against the production build (`pnpm test:e2e` builds first). The API is
 * faked in the browser (`e2e/fake-api.ts`), so no backend is needed.
 *
 * The server matches the build: React Router SSR runs its server, React Router SPA serves
 * `build/client`, and the other routers serve `dist`. Binaries are started directly, not
 * through the package manager, which does not pass the stop signal on.
 */
const reactRouter = existsSync('react-router.config.ts')
const ssr = reactRouter && /ssr:\s*true/.test(readFileSync('react-router.config.ts', 'utf8'))
const port = 4173

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: ssr
      ? './node_modules/.bin/react-router-serve ./build/server/index.js'
      : `./node_modules/.bin/vite preview --outDir ${reactRouter ? 'build/client' : 'dist'} --port ${port} --strictPort`,
    env: { PORT: String(port) },
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
})
