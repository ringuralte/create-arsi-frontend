import { expect, it } from 'vitest'

import { capitalizeFirstLetter } from './capitalize-first-letter'

it.each([
  ['active', 'Active'],
  ['in progress', 'In progress'],
  ['Already', 'Already'],
  ['élan', 'Élan'],
  ['', ''],
])('capitalizes %j as %j', (value, expected) => {
  expect(capitalizeFirstLetter(value)).toBe(expected)
})
