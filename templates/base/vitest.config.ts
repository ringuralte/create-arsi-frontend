import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // Undo every vi.stubGlobal (including stubFetch) after each test.
    unstubGlobals: true,
    // Fixed, fake endpoints: tests never depend on a developer's .env.
    env: { VITE_BASE_URL: 'http://api.test', VITE_BASE_GRAPHQL_URL: 'http://api.test/graphql' },
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['app/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['app/**/*.test.tsx'],
          setupFiles: ['./app/test/setup.ts'],
        },
      },
    ],
  },
})
