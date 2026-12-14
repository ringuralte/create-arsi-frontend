import { QueryClientProvider } from '@tanstack/react-query'
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Outlet } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AppProviders } from '~/components/app-providers'
import { getQueryClient } from '~/lib/query-client'
import Home from '~/routes/home'

import './app.css'

const queryClient = getQueryClient()
function Root() {
  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  )
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <Home /> },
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
    </QueryClientProvider>
  </StrictMode>
)
