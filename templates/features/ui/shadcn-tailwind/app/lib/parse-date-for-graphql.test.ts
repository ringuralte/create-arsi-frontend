import { afterEach, describe, expect, test } from 'vitest'

import {
  formatDateForGraphql,
  formatDateTimeForGraphql,
  parseDateForGraphQL,
} from './parse-date-for-graphql'

const originalTimeZone = process.env.TZ

afterEach(() => {
  process.env.TZ = originalTimeZone
})

// A date-only string is a calendar day, so it must not move when the user is
// behind UTC (New York) or ahead of it (Kolkata).
describe.each(['America/New_York', 'Asia/Kolkata'])('in %s', (timeZone) => {
  test('keeps a calendar day on the same day', () => {
    process.env.TZ = timeZone

    expect(formatDateForGraphql('2026-03-01')).toBe('2026-03-01')
    expect(formatDateTimeForGraphql('2026-03-01')).toBe('2026-03-01 00:00:00')
  })

  test('keeps the wall-clock time of a local date-time', () => {
    process.env.TZ = timeZone

    expect(formatDateTimeForGraphql('2026-03-01T23:30:00')).toBe('2026-03-01 23:30:00')
    expect(formatDateTimeForGraphql('2026-03-01 23:30:00')).toBe('2026-03-01 23:30:00')
    expect(formatDateForGraphql(new Date(2026, 2, 1, 23, 30))).toBe('2026-03-01')
  })
})

describe('invalid input', () => {
  test.each(['', 'not a date', '2026-13-01'])('rejects %j with a clear message', (value) => {
    expect(() => formatDateForGraphql(value)).toThrow(`Invalid date: "${value}"`)
    expect(() => formatDateTimeForGraphql(value)).toThrow(`Invalid date: "${value}"`)
  })

  test('rejects an invalid Date object', () => {
    expect(() => formatDateTimeForGraphql(new Date(Number.NaN))).toThrow('Invalid date')
  })
})

test('keeps the old name as an alias of the date-time format', () => {
  expect(parseDateForGraphQL).toBe(formatDateTimeForGraphql)
})
