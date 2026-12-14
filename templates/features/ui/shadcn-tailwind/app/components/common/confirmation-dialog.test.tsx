import { expect, it, vi } from 'vitest'

import { render, screen, userEvent, within } from '~/test'

import ConfirmationDialog from './confirmation-dialog'

function renderDialog(props: Partial<Parameters<typeof ConfirmationDialog>[0]> = {}) {
  const handlers = { handleConfirm: vi.fn(), handleOpenChange: vi.fn(), onCancel: vi.fn() }
  render(<ConfirmationDialog open isPending={false} {...handlers} {...props} />)
  return handlers
}

it('asks with the default wording', async () => {
  renderDialog()

  const dialog = await screen.findByRole('dialog', { name: 'Delete item' })
  expect(dialog).toHaveAccessibleDescription('Are you sure you want to delete this item?')
})

it('confirms without closing itself, so the caller decides when it is done', async () => {
  const handlers = renderDialog({ title: 'Delete project', description: 'This cannot be undone.' })

  const dialog = await screen.findByRole('dialog', { name: 'Delete project' })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))

  expect(handlers.handleConfirm).toHaveBeenCalledOnce()
  expect(handlers.handleOpenChange).not.toHaveBeenCalled()
})

it('closes and reports a cancel', async () => {
  const handlers = renderDialog()

  const dialog = await screen.findByRole('dialog', { name: 'Delete item' })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

  expect(handlers.handleOpenChange).toHaveBeenCalledWith(false)
  expect(handlers.onCancel).toHaveBeenCalledOnce()
  expect(handlers.handleConfirm).not.toHaveBeenCalled()
})
