import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing'
import { expect, it, vi } from 'vitest'

import { renderWithProviders, screen, userEvent, within } from '~/test'

import { DataExample } from './data-example'

it('filters the table from the search in the URL', async () => {
  renderWithProviders(<DataExample />, { initialPath: '/?q=website' })

  const table = await screen.findByRole('table', { name: 'Sample projects' })
  expect(within(table).getByRole('cell', { name: 'Marketing website' })).toBeInTheDocument()
  expect(within(table).queryByRole('cell', { name: 'Customer dashboard' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Search projects')).toHaveValue('website')
})

it('adds a project and finds it by searching', async () => {
  const user = userEvent.setup()
  const onUrlUpdate = vi.fn<OnUrlUpdateFunction>()
  renderWithProviders(<DataExample />, { onUrlUpdate })
  await screen.findByRole('table', { name: 'Sample projects' })

  await user.type(screen.getByLabelText('Project name'), 'Annual report')
  await user.click(screen.getByRole('button', { name: 'Add project' }))
  expect(await screen.findByText('Project saved.')).toBeInTheDocument()

  await user.type(screen.getByLabelText('Search projects'), 'annual')
  expect(await screen.findByRole('cell', { name: 'Annual report' })).toBeInTheDocument()
  expect(screen.getByText(/1 projects · Page 1 of 1/)).toBeInTheDocument()
  // The search is written to the URL, so it survives a reload.
  expect(onUrlUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ queryString: '?q=annual' }))
})
