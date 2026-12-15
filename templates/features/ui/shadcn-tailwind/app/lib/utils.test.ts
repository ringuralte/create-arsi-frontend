import { describe, expect, it } from 'vitest'

import { chunk } from './utils'

describe('chunk', () => {
  it('splits any items into rows, with a shorter last row', () => {
    expect(chunk(['a', 'b', 'c', 'd', 'e'], 2)).toEqual([['a', 'b'], ['c', 'd'], ['e']])
    expect(chunk([2020, 2021, 2022, 2023], 4)).toEqual([[2020, 2021, 2022, 2023]])
    expect(chunk([], 3)).toEqual([])
  })

  it.each([0, -1, 1.5, Number.NaN])('rejects a size of %s', (size) => {
    expect(() => chunk([1, 2], size)).toThrow(RangeError)
  })
})
