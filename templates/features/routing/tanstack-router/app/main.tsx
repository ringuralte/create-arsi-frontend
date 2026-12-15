import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { AppProviders } from '~/components/app-providers'
import { QueryDevtools } from '~/components/query-devtools'
import { getQueryClient } from '~/lib/query-client'

import { routeTree } from './routeTree.gen'

import './app.css'

const queryClient = getQueryClient()
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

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
