import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'

import AppCalendar, { getCalendarViewMonth } from './app-calendar'
import { MonthPicker } from './month-picker'
import { YearPicker } from './year-picker'

const noop = () => undefined

describe('AppCalendar', () => {
  test('renders an empty value as a prompt instead of selecting today', () => {
    const markup = renderToStaticMarkup(<AppCalendar date={null} setDate={noop} />)

    expect(markup).toContain('Pick a date')
  })

  test('renders a selected date', () => {
    const markup = renderToStaticMarkup(<AppCalendar date="2024-02-03" setDate={noop} />)

    expect(markup).toContain('3rd February 2024')
    expect(markup).not.toContain('Pick a date')
  })

  test('treats a malformed date as empty instead of crashing', () => {
    const markup = renderToStaticMarkup(<AppCalendar date="not a date" setDate={noop} />)

    expect(markup).toContain('Pick a date')
  })

  test('clamps the initial view month to supplied date bounds', () => {
    const today = new Date(2026, 8, 11)
    const minDate = new Date(2035, 0, 1)
    const maxDate = new Date(2035, 11, 31)

    expect(getCalendarViewMonth(today, minDate, maxDate)).toBe(minDate)
    expect(getCalendarViewMonth(new Date(2040, 0, 1), minDate, maxDate)).toBe(maxDate)
    expect(getCalendarViewMonth(new Date(2035, 5, 1), minDate, maxDate)).toEqual(
      new Date(2035, 5, 1)
    )
  })
})

describe('calendar navigation bounds', () => {
  test('disables month navigation beyond inclusive date bounds', () => {
    const markup = renderToStaticMarkup(
      <MonthPicker
        selectedMonth={new Date(2035, 5, 1)}
        minDate={new Date(2035, 0, 1)}
        maxDate={new Date(2035, 11, 31)}
      />
    )

    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Go to previous year"/)
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Go to next year"/)
  })

  test('allows unbounded future years and stops at an inclusive year bound', () => {
    const unboundedMarkup = renderToStaticMarkup(<YearPicker selectedYear={2100} />)
    const boundedMarkup = renderToStaticMarkup(<YearPicker selectedYear={2100} maxYear={2100} />)

    const futureYearButton = unboundedMarkup.match(/<button[^>]*>2100<\/button>/)?.[0]

    expect(futureYearButton).toBeDefined()
    expect(futureYearButton).not.toContain('disabled=""')
    expect(unboundedMarkup).not.toMatch(
      /<button[^>]*disabled=""[^>]*aria-label="Go to next 12 years"/
    )
    expect(boundedMarkup).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Go to next 12 years"/)
  })
})
