import { expect, it } from 'vitest'

import { projectSearchSchema } from './project-search'

it('fills in defaults for a bare URL', () => {
  expect(projectSearchSchema.parse({})).toEqual({ q: '', page: 1 })
})

it('keeps valid values and coerces the ones a router parses as numbers', () => {
  expect(projectSearchSchema.parse({ q: 'website', page: '2' })).toEqual({ q: 'website', page: 2 })
  expect(projectSearchSchema.parse({ q: 123, page: 3 })).toEqual({ q: '123', page: 3 })
})

// A hand-edited or stale URL must fall back, not throw and break the screen.
it.each([['abc'], [0], [-1], [1.5], [null]])('falls back to page 1 for %j', (page) => {
  expect(projectSearchSchema.parse({ q: 'website', page })).toEqual({ q: 'website', page: 1 })
})
