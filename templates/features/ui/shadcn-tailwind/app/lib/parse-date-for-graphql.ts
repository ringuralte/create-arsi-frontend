import { format, isValid, parseISO } from 'date-fns'

/**
 * Formats dates for Lighthouse's `Date` and `DateTime` scalars (`Y-m-d` and `Y-m-d H:i:s`).
 *
 * Those scalars carry no time zone: Laravel reads the value in its `app.timezone`. These helpers
 * send the user's own wall-clock day and time, so a date picked in the browser stays that day.
 * A string such as `'2026-03-01'` is read as a local calendar day, not as UTC midnight. If the
 * server must know the user's offset, use Lighthouse's `DateTimeTz` or `DateTimeUtc` scalar
 * and send an ISO string instead.
 */
function toLocalDate(value: string | Date): Date {
  const date = typeof value === 'string' ? parseISO(value) : value
  if (!isValid(date)) {
    throw new Error(`Invalid date: "${typeof value === 'string' ? value : String(value)}"`)
  }

  return date
}

/** Formats a day for a Lighthouse `Date` argument, e.g. `'2026-03-01'`. */
export function formatDateForGraphql(value: string | Date): string {
  return format(toLocalDate(value), 'yyyy-MM-dd')
}

/** Formats a local date-time for a Lighthouse `DateTime` argument, e.g. `'2026-03-01 09:30:00'`. */
export function formatDateTimeForGraphql(value: string | Date): string {
  return format(toLocalDate(value), 'yyyy-MM-dd HH:mm:ss')
}

/** @deprecated Use `formatDateTimeForGraphql`, or `formatDateForGraphql` for a `Date` argument. */
export const parseDateForGraphQL = formatDateTimeForGraphql
