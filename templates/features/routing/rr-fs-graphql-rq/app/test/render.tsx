import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing'
import type { ReactElement } from 'react'
import { createRoutesStub, Outlet } from 'react-router'

import { createTestQueryClient } from './query-client'
import { TestProviders } from './test-providers'

export interface RenderWithProvidersOptions {
  /** The URL the screen starts on, search params included (`/?q=website`). */
  initialPath?: string
  /** Other paths the screen may navigate to. Each renders `Page <path>`, so tests can assert it. */
  otherPaths?: string[]
  /** Pass one to seed the cache or to inspect it afterwards; a fresh one is created otherwise. */
  queryClient?: QueryClient
  /** Called on every nuqs URL update; pass a `vi.fn()` to assert search-param changes. */
  onUrlUpdate?: OnUrlUpdateFunction
}

/**
 * Renders `ui` at `initialPath` inside what every screen expects: React Query, the UI
 * layer's providers (`./test-providers.tsx`), a React Router stub and the app's nuqs adapter,
 * so URL state reads from and writes to the stub's location. Render a route module's default
 * export as `ui`; loaders and actions are not run.
 */
export function renderWithProviders(
  ui: ReactElement,
  {
    initialPath = '/',
    otherPaths = [],
    queryClient = createTestQueryClient(),
    onUrlUpdate,
  }: RenderWithProvidersOptions = {}
) {
  const { pathname: path, search } = new URL(initialPath, 'http://localhost')
  const Stub = createRoutesStub([
    {
      Component: () => (
        <NuqsTestingAdapter searchParams={search} hasMemory onUrlUpdate={onUrlUpdate}>
          <Outlet />
        </NuqsTestingAdapter>
      ),
      children: [
        { path, Component: () => ui },
        ...otherPaths.map((other) => ({ path: other, Component: () => <p>Page {other}</p> })),
      ],
    },
  ])

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <TestProviders>
          <Stub initialEntries={[initialPath]} />
        </TestProviders>
      </QueryClientProvider>
    ),
  }
}
