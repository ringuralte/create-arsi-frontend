import { expect, it } from 'vitest'

import { renderWithProviders, screen, userEvent, within } from '~/test'

import { projectSearchSchema } from '../features/projects/project-search'
import { DataExample } from './data-example'

// TanStack Router validates the route's search with this schema; React Router ignores it.
const validateSearch = projectSearchSchema

it('filters the table from the search in the URL', async () => {
  renderWithProviders(<DataExample />, { initialPath: '/?q=website', validateSearch })

  const table = await screen.findByRole('table', { name: 'Sample projects' })
  expect(within(table).getByRole('cell', { name: 'Marketing website' })).toBeInTheDocument()
  expect(within(table).queryByRole('cell', { name: 'Customer dashboard' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Search projects')).toHaveValue('website')
})

it('adds a project and finds it by searching', async () => {
  const user = userEvent.setup()
  const { searchParams } = renderWithProviders(<DataExample />, { validateSearch })
  await screen.findByRole('table', { name: 'Sample projects' })

  await user.type(screen.getByLabelText('Project name'), 'Annual report')
  await user.click(screen.getByRole('button', { name: 'Add project' }))
  expect(await screen.findByText('Project saved.')).toBeInTheDocument()

  await user.type(screen.getByLabelText('Search projects'), 'annual')
  expect(await screen.findByRole('cell', { name: 'Annual report' })).toBeInTheDocument()
  expect(screen.getByText(/1 projects · Page 1 of 1/)).toBeInTheDocument()
  // The search is written to the URL, so it survives a reload.
  expect(searchParams().get('q')).toBe('annual')
})
