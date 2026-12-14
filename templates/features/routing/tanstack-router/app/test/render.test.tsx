import { expect, it } from 'vitest'

import { act, renderWithProviders, screen } from '~/test'

// `otherPaths` lets a test follow a screen that navigates away, without the real routes.
it('renders the other paths a screen navigates to', async () => {
  const { router } = renderWithProviders(<p>Start</p>, { otherPaths: ['/done'] })
  expect(await screen.findByText('Start')).toBeInTheDocument()

  // history.push takes any path; navigate() only accepts the app's registered routes.
  act(() => router.history.push('/done'))

  expect(await screen.findByText('Page /done')).toBeInTheDocument()
})
