import { expect, it, vi } from 'vitest'

import { createTestQueryClient, renderWithProviders, screen, userEvent, within } from '~/test'

import { getProjectStore } from '../features/projects/project-queries'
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

it('edits a project', async () => {
  const user = userEvent.setup()
  renderWithProviders(<DataExample />, { validateSearch })
  await screen.findByRole('table', { name: 'Sample projects' })

  await user.click(screen.getByRole('button', { name: 'Edit Marketing website' }))
  const form = screen.getByRole('form', { name: 'Edit project' })
  await user.clear(within(form).getByLabelText('Project name'))
  await user.type(within(form).getByLabelText('Project name'), 'Brand website')
  await user.selectOptions(within(form).getByLabelText('Project status'), 'Complete')
  await user.click(within(form).getByRole('button', { name: 'Save project' }))

  expect(await screen.findByText('Project saved.')).toBeInTheDocument()
  const row = (await screen.findByRole('cell', { name: 'Brand website' })).closest('tr')
  expect(row).toHaveTextContent('Complete')
  expect(screen.getByRole('form', { name: 'Add project' })).toBeInTheDocument()
})

it('deletes a project only after the user confirms', async () => {
  const user = userEvent.setup()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  renderWithProviders(<DataExample />, { validateSearch })
  await screen.findByRole('table', { name: 'Sample projects' })

  await user.click(screen.getByRole('button', { name: 'Delete Marketing website' }))
  expect(confirm).toHaveBeenLastCalledWith('Delete Marketing website?')
  expect(screen.getByRole('cell', { name: 'Marketing website' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete Marketing website' }))
  expect(await screen.findByText('Project deleted.')).toBeInTheDocument()
  expect(screen.queryByRole('cell', { name: 'Marketing website' })).not.toBeInTheDocument()
  confirm.mockRestore()
})

it('pages through the projects', async () => {
  const user = userEvent.setup()
  const { searchParams } = renderWithProviders(<DataExample />, { validateSearch })
  await screen.findByRole('table', { name: 'Sample projects' })
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Next page' }))

  expect(await screen.findByRole('cell', { name: 'Booking portal' })).toBeInTheDocument()
  expect(screen.getByText(/4 projects · Page 2 of 2/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  expect(searchParams().get('page')).toBe('2')
})

it('goes back a page when the last project on the current page is deleted', async () => {
  const user = userEvent.setup()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { searchParams } = renderWithProviders(<DataExample />, {
    initialPath: '/?page=2',
    validateSearch,
  })
  await screen.findByRole('cell', { name: 'Booking portal' })

  await user.click(screen.getByRole('button', { name: 'Delete Booking portal' }))

  expect(await screen.findByText(/3 projects · Page 1 of 1/)).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'Marketing website' })).toBeInTheDocument()
  expect(searchParams().get('page') ?? '1').toBe('1')
  confirm.mockRestore()
})

it('says so when nothing matches the search', async () => {
  renderWithProviders(<DataExample />, { initialPath: '/?q=nothing-like-this', validateSearch })

  expect(await screen.findByText('No projects match your search.')).toBeInTheDocument()
  expect(screen.getByText(/0 projects · Page 1 of 1/)).toBeInTheDocument()
})

it('offers to try again when the projects cannot be loaded', async () => {
  const user = userEvent.setup()
  const queryClient = createTestQueryClient()
  vi.spyOn(getProjectStore(queryClient), 'list').mockRejectedValueOnce(new Error('Offline'))
  renderWithProviders(<DataExample />, { queryClient, validateSearch })

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Sample projects could not be loaded.')

  await user.click(within(alert).getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('table', { name: 'Sample projects' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('shows why a save failed', async () => {
  const user = userEvent.setup()
  const queryClient = createTestQueryClient()
  vi.spyOn(getProjectStore(queryClient), 'save').mockRejectedValueOnce(
    new Error('A project with that name already exists.')
  )
  renderWithProviders(<DataExample />, { queryClient, validateSearch })
  await screen.findByRole('table', { name: 'Sample projects' })

  await user.type(screen.getByLabelText('Project name'), 'Marketing website')
  await user.click(screen.getByRole('button', { name: 'Add project' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'A project with that name already exists.'
  )
  expect(screen.queryByText('Project saved.')).not.toBeInTheDocument()
})
