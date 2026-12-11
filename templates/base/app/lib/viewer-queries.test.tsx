import { useQuery } from '@tanstack/react-query'
import { expect, it } from 'vitest'

import {
  graphqlData,
  graphqlError,
  isOperation,
  renderWithProviders,
  screen,
  stubFetch,
} from '~/test'

import { isAuthenticationError } from './auth-error'
import { parseGraphqlErrors } from './parse-graphql-errors'
import { viewerQueryOptions } from './viewer-queries'

// A stand-in for a screen that loads the signed-in user. Requests go through the real
// transport; only `fetch` is replaced.
function Viewer() {
  const viewer = useQuery(viewerQueryOptions())
  if (viewer.isPending) return <p>Loading…</p>
  if (viewer.isError && isAuthenticationError(viewer.error)) return <p role="alert">Please sign in.</p>
  if (viewer.isError) return <p role="alert">{parseGraphqlErrors(viewer.error).join(' ')}</p>
  return <p>Signed in as {viewer.data.viewer?.name ?? 'nobody'}</p>
}

it('shows the signed-in user', async () => {
  const sent = stubFetch((request) => {
    if (isOperation(request, 'Viewer')) {
      return graphqlData({ viewer: { id: '1', name: 'Alex Morgan', email: 'alex@example.com' } })
    }
  })

  renderWithProviders(<Viewer />)

  expect(await screen.findByText('Signed in as Alex Morgan')).toBeInTheDocument()
  expect(sent).toHaveLength(1)
  expect(sent[0].url).toBe('http://api.test/graphql')
  expect(sent[0].init.signal).toBeInstanceOf(AbortSignal)
})

it('asks to sign in when Lighthouse reports an expired session with HTTP 200', async () => {
  stubFetch((request) => {
    if (isOperation(request, 'Viewer')) return graphqlError('Unauthenticated.')
  })

  renderWithProviders(<Viewer />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Please sign in.')
})

it('shows a permission error without asking to sign in again', async () => {
  stubFetch((request) => {
    if (isOperation(request, 'Viewer')) return new Response('Forbidden', { status: 403 })
  })

  renderWithProviders(<Viewer />)

  expect(await screen.findByRole('alert')).not.toHaveTextContent('Please sign in.')
})
