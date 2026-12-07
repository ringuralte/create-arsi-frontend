import { expect, it } from 'vitest'

import { renderWithProviders, screen, userEvent, within } from '~/test'

import { StarterScreen } from './starter-screen'

it('validates the form, then confirms the submission', async () => {
  const user = userEvent.setup()
  renderWithProviders(<StarterScreen />)

  await user.click(await screen.findByRole('button', { name: 'Submit example' }))
  expect(await screen.findByText('Enter at least two characters')).toBeInTheDocument()

  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Alex Morgan')
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'alex@example.com')
  await user.click(screen.getByRole('button', { name: 'Submit example' }))

  expect(await screen.findByText('Example submitted')).toBeInTheDocument()
})

it('asks before resetting the form', async () => {
  const user = userEvent.setup()
  renderWithProviders(<StarterScreen />)

  await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Alex Morgan')
  await user.click(screen.getByRole('button', { name: 'Reset form' }))
  const dialog = await screen.findByRole('dialog', { name: 'Reset the example?' })
  await user.click(within(dialog).getByRole('button', { name: 'Reset form' }))

  expect(await screen.findByText('Form reset')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('')
})
