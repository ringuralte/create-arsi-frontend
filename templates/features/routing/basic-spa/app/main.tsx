import { QueryClientProvider } from '@tanstack/react-query'
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Outlet } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AppProviders } from '~/components/app-providers'
import { QueryDevtools } from '~/components/query-devtools'
import { getQueryClient } from '~/lib/query-client'

import './app.css'

const queryClient = getQueryClient()
function Root() {
  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  )
}

// Each page loads its own code when first visited. Add routes the same way.
const router = createBrowserRouter([
  {
    element: <Root />,
    // Shown while the first page's code loads (blank, as before the app's code arrived).
    HydrateFallback: () => null,
    children: [
      { path: '/', lazy: { Component: async () => (await import('~/routes/home')).default } },
      {
        path: '*',
        element: (
          <main>
            <h1>Page not found</h1>
            <a href="/">Return home</a>
          </main>
        ),
      },
    ],
  },
])
const element = document.getElementById('root')
if (!element) throw new Error('Missing #root element')

createRoot(element).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
      <QueryDevtools />
    </QueryClientProvider>
  </StrictMode>
)
