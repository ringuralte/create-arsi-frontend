import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // Undo every vi.stubGlobal after each test.
    unstubGlobals: true,
    // Fixed, fake endpoints: tests never depend on a developer's .env.
    env: { VITE_BASE_URL: 'http://api.test', VITE_BASE_GRAPHQL_URL: 'http://api.test/graphql' },
    // Report only, never a gate: `test:coverage` prints a summary and writes coverage/index.html.
    // Routes stay in, so the report shows which screens have no test yet.
    coverage: {
      provider: 'v8',
      include: ['app/**/*.{ts,tsx}'],
      exclude: [
        'app/gql/**',
        'app/routeTree.gen.ts',
        'app/test/**',
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
      ],
      reporter: ['text-summary', 'html'],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['app/**/*.test.ts'],
          setupFiles: ['./app/test/msw-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['app/**/*.test.tsx'],
          setupFiles: ['./app/test/msw-setup.ts', './app/test/setup.ts'],
        },
      },
    ],
  },
})
