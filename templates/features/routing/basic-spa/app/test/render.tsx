import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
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
  /**
   * TanStack Router only: the screen's route schema, so `useSearch()` sees typed values. React
   * Router ignores it; nuqs parses the search params there.
   */
  validateSearch?: unknown
}

/**
 * Renders `ui` at `initialPath` inside what every screen expects: React Query, the UI
 * layer's providers (`./test-providers.tsx`), a React Router stub and nuqs's testing adapter.
 * The adapter starts from `initialPath`'s search params and keeps later updates in memory;
 * read them with the returned `searchParams()`. (The app's React Router adapter reads
 * `window.location`, which a router stub never sets.) Route loaders and actions are not run;
 * render the route module's default export as `ui`.
 */
export function renderWithProviders(
  ui: ReactElement,
  {
    initialPath = '/',
    otherPaths = [],
    queryClient = createTestQueryClient(),
  }: RenderWithProvidersOptions = {}
) {
  const { pathname: path, search } = new URL(initialPath, 'http://localhost')
  let current = new URLSearchParams(search)
  const Stub = createRoutesStub([
    {
      Component: () => (
        <NuqsTestingAdapter
          searchParams={search}
          hasMemory
          onUrlUpdate={({ searchParams }) => {
            current = searchParams
          }}
        >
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
    /** The search params as the screen last wrote them. */
    searchParams: () => new URLSearchParams(current),
    ...render(
      <QueryClientProvider client={queryClient}>
        <TestProviders>
          <Stub initialEntries={[initialPath]} />
        </TestProviders>
      </QueryClientProvider>
    ),
  }
}
