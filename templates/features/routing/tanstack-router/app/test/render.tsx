import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing'
import type { ReactElement } from 'react'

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
 * layer's providers (`./test-providers.tsx`), an in-memory TanStack router and nuqs's testing
 * adapter, which starts from `initialPath`'s search params and keeps later updates in memory.
 * The router renders after its first load, so start with `await screen.findBy...`. Route
 * loaders are not run; render the route's component as `ui`.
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
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: () => (
      <NuqsTestingAdapter searchParams={search} hasMemory onUrlUpdate={onUrlUpdate}>
        <Outlet />
      </NuqsTestingAdapter>
    ),
  })
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path, component: () => ui }),
    ...otherPaths.map((other) =>
      createRoute({
        getParentRoute: () => rootRoute,
        path: other,
        component: () => <p>Page {other}</p>,
      })
    ),
  ]
  const router = createRouter({
    routeTree: rootRoute.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    context: { queryClient },
  })

  return {
    queryClient,
    router,
    ...render(
      <QueryClientProvider client={queryClient}>
        <TestProviders>
          <RouterProvider router={router} />
        </TestProviders>
      </QueryClientProvider>
    ),
  }
}
