import { describe, expect, it, vi } from 'vitest'

import { formatIndianNumber, parseCurrency } from './parse-currency'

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

describe('formatter reuse', () => {
  it('builds one formatter per precision, however many values it formats', () => {
    const NumberFormat = vi.spyOn(Intl, 'NumberFormat')
    for (let value = 0; value < 50; value++) {
      parseCurrency(value, 4)
      parseCurrency(value, 5)
    }
    expect(NumberFormat).toHaveBeenCalledTimes(2)
    // Each precision keeps its own digits.
    expect(parseCurrency(1, 4)).toBe('₹1.0000')
    expect(parseCurrency(1, 5)).toBe('₹1.00000')
    NumberFormat.mockRestore()
  })

  it('formats plain numbers with Indian grouping', () => {
    expect(formatIndianNumber(123456)).toBe('1,23,456')
  })
})
