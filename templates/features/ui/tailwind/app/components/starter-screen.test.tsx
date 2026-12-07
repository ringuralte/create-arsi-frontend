import { expect, it } from 'vitest'

import { renderWithProviders, screen, userEvent } from '~/test'

import { StarterScreen } from './starter-screen'

it('toggles the dark theme', async () => {
  const user = userEvent.setup()
  renderWithProviders(<StarterScreen />)

  const toggle = await screen.findByRole('button', { name: 'Dark theme' })
  expect(toggle).toHaveAttribute('aria-pressed', 'false')

  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
})
