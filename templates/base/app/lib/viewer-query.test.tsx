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

import { parseGraphqlErrors } from './parse-graphql-errors'
import { viewerQueryOptions } from './viewer-query'

// A stand-in for a screen that loads the signed-in user. Requests go through the real
// transport; only `fetch` is replaced.
function Viewer() {
  const viewer = useQuery(viewerQueryOptions())
  if (viewer.isPending) return <p>Loading…</p>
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

it('shows the error Lighthouse returns for an expired session', async () => {
  stubFetch((request) => {
    if (isOperation(request, 'Viewer')) return graphqlError('Unauthenticated.')
  })

  renderWithProviders(<Viewer />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Unauthenticated.')
})
