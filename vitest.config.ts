import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

const templateApp = fileURLToPath(new URL('./templates/base/app/', import.meta.url))

export default defineConfig({
  test: {
    testTimeout: 15_000,
    // Undo every vi.stubGlobal after each test, as generated apps do.
    unstubGlobals: true,
    projects: [
      {
        extends: true,
        test: { name: 'cli', include: ['tests/**/*.test.{js,ts}'] },
      },
      // The shipped unit tests that need no UI layer, run as a generated app runs them: `~` alias,
      // fake API URLs and the MSW server. `prepublishOnly` covers them without the 18-app matrix.
      {
        extends: true,
        resolve: { alias: { '~/': templateApp } },
        test: {
          name: 'templates',
          environment: 'node',
          include: [
            'templates/base/app/lib/graphql-client.test.ts',
            'templates/base/app/lib/upload-with-progress.test.ts',
            'templates/base/app/lib/backend/laravel.test.ts',
            'templates/base/app/lib/parse-currency.test.ts',
            'templates/base/app/lib/capitalize-first-letter.test.ts',
            'templates/base/app/lib/query-client.test.ts',
            'templates/base/app/lib/base-url.test.ts',
            'templates/base/app/lib/clear-identity.test.ts',
            'templates/base/app/features/projects/project-store.test.ts',
            'templates/base/app/features/projects/project-queries.test.ts',
            'templates/base/app/graphql/operations.test.ts',
            'templates/base/app/test/server.test.ts',
          ],
          setupFiles: ['templates/base/app/test/msw-setup.ts'],
          env: {
            VITE_BASE_URL: 'http://api.test',
            VITE_BASE_GRAPHQL_URL: 'http://api.test/graphql',
          },
        },
      },
    ],
  },
})
