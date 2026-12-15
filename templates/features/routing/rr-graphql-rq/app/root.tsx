import { QueryClientProvider } from '@tanstack/react-query'
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'

import { AppProviders } from '~/components/app-providers'
import { QueryDevtools } from '~/components/query-devtools'
import { getQueryClient } from '~/lib/query-client'

import type { Route } from './+types/root'

import './app.css'

export function Layout({ children }: { children: ReactNode }) {
  // The browser's shared client, so clientLoader guards see the same cache; fresh per SSR request.
  const [queryClient] = useState(getQueryClient)
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/arsi_logo.svg" />
        <Meta />
        <Links />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <NuqsAdapter>
            <AppProviders>{children}</AppProviders>
          </NuqsAdapter>
          <QueryDevtools />
        </QueryClientProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404
  return (
    <main style={{ padding: '2rem' }}>
      <h1>{notFound ? 'Page not found' : 'Something went wrong'}</h1>
      <p>{notFound ? 'That address does not exist.' : 'Please try again.'}</p>
      <a href="/">Return home</a>
    </main>
  )
}
