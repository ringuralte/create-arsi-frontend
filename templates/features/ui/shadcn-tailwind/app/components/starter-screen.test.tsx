import { expect, it } from 'vitest'

import { renderWithProviders, screen, userEvent } from '~/test'

import { StarterScreen } from './starter-screen'

it('validates the form, then confirms the submission', async () => {
  const user = userEvent.setup()
  renderWithProviders(<StarterScreen />)

  await user.click(await screen.findByRole('button', { name: 'Submit example' }))
  expect(await screen.findByText('Enter at least two characters')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true')

  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Alex Morgan')
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'alex@example.com')
  await user.click(screen.getByRole('button', { name: 'Submit example' }))

  expect(await screen.findByText('Example submitted')).toBeInTheDocument()
})
