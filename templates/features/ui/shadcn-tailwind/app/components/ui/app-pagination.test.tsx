import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'

import AppPagination from './app-pagination'
import { PaginationLink } from './pagination'

const noop = () => undefined

describe('PaginationLink', () => {
  test('renders href navigation as an anchor with native link semantics', () => {
    const markup = renderToStaticMarkup(<PaginationLink href="/projects?page=2">2</PaginationLink>)

    expect(markup).toMatch(/^<a\b/)
    expect(markup).toContain('href="/projects?page=2"')
    expect(markup).not.toContain('role="button"')
  })
})

describe('AppPagination', () => {
  test('renders callback pagination as buttons and marks the current page', () => {
    const markup = renderToStaticMarkup(
      <AppPagination currentPage={2} lastPage={5} handlePagePagination={noop} />
    )

    expect(markup).not.toContain('<a')
    expect(markup).toMatch(/<button[^>]*type="button"[^>]*aria-current="page"[^>]*>2<\/button>/)
  })

  test('keeps ellipses inside pagination list items', () => {
    const markup = renderToStaticMarkup(
      <AppPagination currentPage={5} lastPage={10} handlePagePagination={noop} />
    )

    expect(markup).toMatch(
      /<li[^>]*data-slot="pagination-item"[^>]*><span[^>]*data-slot="pagination-ellipsis"/
    )
  })

  test('renders a bounded number of controls for huge page counts', () => {
    const markup = renderToStaticMarkup(
      <AppPagination
        currentPage={500_000_000}
        lastPage={Number.MAX_SAFE_INTEGER}
        handlePagePagination={noop}
      />
    )

    expect(markup.match(/data-slot="pagination-item"/g)).toHaveLength(9)
    expect(markup).toContain('>500000000</button>')
    expect(markup).toContain(`>${Number.MAX_SAFE_INTEGER}</button>`)
  })
})
