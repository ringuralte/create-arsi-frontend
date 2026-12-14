import { useQuery } from '@tanstack/react-query'
import { expect, it } from 'vitest'

import { ViewerDocument } from '~/gql/graphql'
import { api, forbidden, renderWithProviders, screen, server, sessionExpired } from '~/test'

import { isAuthenticationError } from './auth-error'
import { parseGraphqlErrors, transportErrorMessages } from './parse-graphql-errors'
import { viewerQueryOptions } from './viewer-queries'

// A stand-in for a screen that loads the signed-in user. Requests go through the real
// transport; MSW answers them (`app/test/handlers.ts` holds the default Viewer answer).
function Viewer() {
  const viewer = useQuery(viewerQueryOptions())
  if (viewer.isPending) return <p>Loading…</p>
  if (viewer.isError && isAuthenticationError(viewer.error))
    return <p role="alert">Please sign in.</p>
  if (viewer.isError) return <p role="alert">{parseGraphqlErrors(viewer.error).join(' ')}</p>
  return <p>Signed in as {viewer.data.viewer?.name ?? 'nobody'}</p>
}

it('shows the signed-in user', async () => {
  renderWithProviders(<Viewer />)

  expect(await screen.findByText('Signed in as Alex Morgan')).toBeInTheDocument()
})

it('asks to sign in when the session has expired', async () => {
  server.use(api.query(ViewerDocument, () => sessionExpired()))

  renderWithProviders(<Viewer />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Please sign in.')
})

it('shows a permission error without asking to sign in again', async () => {
  server.use(api.query(ViewerDocument, () => forbidden()))

  renderWithProviders(<Viewer />)

  expect(await screen.findByRole('alert')).toHaveTextContent(transportErrorMessages.forbidden)
})
