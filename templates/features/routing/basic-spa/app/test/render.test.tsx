import { useNavigate } from 'react-router'
import { expect, it } from 'vitest'

import { renderWithProviders, screen, userEvent } from '~/test'

function FinishButton() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => void navigate('/done')}>
      Finish
    </button>
  )
}

// `otherPaths` lets a test follow a screen that navigates away, without the real routes.
it('renders the other paths a screen navigates to', async () => {
  renderWithProviders(<FinishButton />, { otherPaths: ['/done'] })

  await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

  expect(await screen.findByText('Page /done')).toBeInTheDocument()
})
