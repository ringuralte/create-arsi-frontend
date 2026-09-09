import { NuqsAdapter } from 'nuqs/adapters/tanstack-router'
import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: ErrorScreen,
})

function Root() { return <NuqsAdapter><Outlet /></NuqsAdapter> }

function NotFound() {
  return <main style={{ padding: '2rem' }}><h1>Page not found</h1><Link to="/">Return home</Link></main>
}

function ErrorScreen({ reset }: { reset: () => void }) {
  return <main style={{ padding: '2rem' }}><h1>Something went wrong</h1><button type="button" onClick={reset}>Try again</button></main>
}
