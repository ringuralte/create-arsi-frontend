import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import type { AnyValidator } from '@tanstack/react-router'
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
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
  /**
   * The schema of the route the screen belongs to (its `validateSearch`), so `useSearch()`
   * returns the same typed, defaulted values as in the app.
   */
  validateSearch?: AnyValidator
}

/**
 * Renders `ui` at `initialPath` inside what every screen expects: React Query, the UI
 * layer's providers (`./test-providers.tsx`) and an in-memory TanStack router, whose location
 * the returned `searchParams()` reads. The router renders after its first load, so start with
 * `await screen.findBy...`. Route loaders are not run; render the route's component as `ui`.
 */
export function renderWithProviders(
  ui: ReactElement,
  {
    initialPath = '/',
    otherPaths = [],
    queryClient = createTestQueryClient(),
    validateSearch,
  }: RenderWithProvidersOptions = {}
) {
  const { pathname: path } = new URL(initialPath, 'http://localhost')
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: Outlet,
  })
  const routes = [
    createRoute({ getParentRoute: () => rootRoute, path, component: () => ui, validateSearch }),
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
    /** The search params of the router's current location. */
    searchParams: () => new URLSearchParams(router.state.location.searchStr),
    ...render(
      <QueryClientProvider client={queryClient}>
        <TestProviders>
          <RouterProvider router={router} />
        </TestProviders>
      </QueryClientProvider>
    ),
  }
}
