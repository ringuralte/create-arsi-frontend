import { describe, expect, test, vi } from 'vitest'

import { render, screen, userEvent } from '~/test'

import AppCalendar, { getCalendarViewMonth } from './app-calendar'
import { MonthPicker } from './month-picker'
import { YearPicker } from './year-picker'

describe('AppCalendar', () => {
  test('shows an empty value as a prompt instead of selecting today', () => {
    render(<AppCalendar date={null} setDate={() => undefined} />)

    expect(screen.getByRole('button', { name: 'Pick a date' })).toBeInTheDocument()
  })

  test('shows the selected date', () => {
    render(<AppCalendar date="2024-02-03" setDate={() => undefined} />)

    expect(screen.getByRole('button', { name: /3rd February 2024/ })).toBeInTheDocument()
  })

  test('treats a malformed date as empty instead of crashing', () => {
    render(<AppCalendar date="not a date" setDate={() => undefined} />)

    expect(screen.getByRole('button', { name: 'Pick a date' })).toBeInTheDocument()
  })

  test('reports the picked day as yyyy-MM-dd', async () => {
    const setDate = vi.fn()
    render(<AppCalendar date="2024-02-03" setDate={setDate} />)

    await userEvent.click(screen.getByRole('button', { name: /3rd February 2024/ }))
    await userEvent.click(await screen.findByRole('button', { name: /February 10th, 2024/ }))

    expect(setDate).toHaveBeenCalledExactlyOnceWith('2024-02-10')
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
    render(
      <MonthPicker
        selectedMonth={new Date(2035, 5, 1)}
        minDate={new Date(2035, 0, 1)}
        maxDate={new Date(2035, 11, 31)}
      />
    )

    expect(screen.getByRole('button', { name: 'Go to previous year' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Go to next year' })).toBeDisabled()
  })

  test('allows unbounded future years and stops at an inclusive year bound', () => {
    const { unmount } = render(<YearPicker selectedYear={2100} />)

    expect(screen.getByRole('button', { name: '2100' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Go to next 12 years' })).toBeEnabled()
    unmount()

    render(<YearPicker selectedYear={2100} maxYear={2100} />)

    expect(screen.getByRole('button', { name: 'Go to next 12 years' })).toBeDisabled()
  })
})
