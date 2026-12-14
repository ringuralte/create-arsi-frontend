import { describe, expect, test, vi } from 'vitest'

import { render, screen, userEvent, within } from '~/test'

import AppPagination from './app-pagination'
import { PaginationLink } from './pagination'

describe('PaginationLink', () => {
  test('renders href navigation as a real link', () => {
    render(<PaginationLink href="/projects?page=2">2</PaginationLink>)

    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('href', '/projects?page=2')
  })
})

describe('AppPagination', () => {
  test('marks the current page and reports the page the user picks', async () => {
    const handlePagePagination = vi.fn()
    render(
      <AppPagination currentPage={2} lastPage={5} handlePagePagination={handlePagePagination} />
    )

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: '3' })).not.toHaveAttribute('aria-current')

    await userEvent.click(screen.getByRole('button', { name: '4' }))

    expect(handlePagePagination).toHaveBeenCalledExactlyOnceWith(4)
  })

  test('collapses distant pages into list items with an ellipsis', () => {
    render(<AppPagination currentPage={5} lastPage={10} handlePagePagination={() => undefined} />)

    const pages = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(pages).toEqual(['1', 'More pages', '3', '4', '5', '6', '7', 'More pages', '10'])
  })

  test('renders a bounded number of controls for huge page counts', () => {
    render(
      <AppPagination
        currentPage={500_000_000}
        lastPage={Number.MAX_SAFE_INTEGER}
        handlePagePagination={() => undefined}
      />
    )

    const list = screen.getByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(9)
    expect(screen.getByRole('button', { name: '500000000' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(
      screen.getByRole('button', { name: String(Number.MAX_SAFE_INTEGER) })
    ).toBeInTheDocument()
  })
})
