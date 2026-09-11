import { describe, expect, it } from 'vitest'

import { parseCurrency } from './parse-currency'

describe('currency display precision', () => {
  it('rounds to whole rupees when zero decimal places are requested', () => {
    expect(parseCurrency(1234.567, 0)).toBe('₹1,235')
  })

  it('uses exactly the requested precision for positive and negative values', () => {
    expect(parseCurrency(1234.567, 1)).toBe('₹1,234.6')
    expect(parseCurrency(-1234.567, 0)).toBe('-₹1,235')
    expect(parseCurrency(12)).toBe('₹12.00')
    expect(parseCurrency(12, 3)).toBe('₹12.000')
  })
})
