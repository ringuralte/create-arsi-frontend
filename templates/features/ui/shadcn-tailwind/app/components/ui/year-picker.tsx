import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { chunk, cn } from '~/lib/utils'

import { buttonVariants } from './button'

type ButtonVariant =
  | 'default'
  | 'outline'
  | 'ghost'
  | 'link'
  | 'destructive'
  | 'secondary'
  | null
  | undefined

function YearPicker({
  onYearSelect,
  selectedYear,
  minYear,
  maxYear,
  disabledYears,
  callbacks,
  onDecadeBackward,
  onDecadeForward,
  variant,
}: React.HTMLAttributes<HTMLDivElement> & {
  onYearSelect?: (year: number) => void
  selectedYear?: number
  minYear?: number
  maxYear?: number
  disabledYears?: number[]
  callbacks?: {
    yearLabel?: (year: number) => string
  }
  onDecadeBackward?: () => void
  onDecadeForward?: () => void
  variant?: {
    calendar?: {
      main?: ButtonVariant
      selected?: ButtonVariant
    }
    chevrons?: ButtonVariant
  }
}) {
  const [year, setYear] = useState<number>(() => {
    return selectedYear ?? new Date().getFullYear()
  })
  const [menuYear, setMenuYear] = useState<number>(year)

  const effectiveMinYear =
    minYear !== undefined && maxYear !== undefined && minYear > maxYear ? maxYear : minYear

  const disabledYearsMapped = disabledYears?.map((y) => y)

  const years = Array.from({ length: 12 }, (_, i) => menuYear - 6 + i)
  const firstVisibleYear = years[0]
  const lastVisibleYear = years.at(-1)

  return (
    <>
      <div className="relative flex items-center justify-center pt-1">
        <div className="text-sm font-medium">
          {years[0]}
          {' – '}
          {years[11]}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={
              effectiveMinYear !== undefined &&
              firstVisibleYear !== undefined &&
              firstVisibleYear <= effectiveMinYear
            }
            aria-label="Go to previous 12 years"
            onClick={() => {
              setMenuYear(menuYear - 12)
              if (onDecadeBackward) onDecadeBackward()
            }}
            className={cn(
              buttonVariants({ variant: variant?.chevrons ?? 'outline' }),
              `absolute left-1 inline-flex size-7 items-center justify-center p-0`
            )}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={
              maxYear !== undefined && lastVisibleYear !== undefined && lastVisibleYear >= maxYear
            }
            aria-label="Go to next 12 years"
            onClick={() => {
              setMenuYear(menuYear + 12)
              if (onDecadeForward) onDecadeForward()
            }}
            className={cn(
              buttonVariants({ variant: variant?.chevrons ?? 'outline' }),
              `absolute right-1 inline-flex size-7 items-center justify-center p-0`
            )}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
      <table className="w-full border-collapse">
        <tbody>
          {chunk(years, 4).map((yearChunk) => (
            <tr key={`year-row-${yearChunk[0]}`} className="mt-2 flex w-full">
              {yearChunk.map((y) => (
                <td
                  key={y}
                  className={`[&:has([data-selected=true])]:bg-accent relative h-10 w-1/4 p-0 text-center text-sm focus-within:relative focus-within:z-20 first:[&:has([data-selected=true])]:rounded-l-md last:[&:has([data-selected=true])]:rounded-r-md`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setYear(y)
                      if (onYearSelect) onYearSelect(y)
                    }}
                    disabled={
                      (maxYear !== undefined ? y > maxYear : false) ||
                      (effectiveMinYear !== undefined ? y < effectiveMinYear : false) ||
                      (disabledYearsMapped ? disabledYearsMapped.includes(y) : false)
                    }
                    data-selected={year === y}
                    className={cn(
                      buttonVariants({
                        variant:
                          year === y
                            ? (variant?.calendar?.selected ?? 'default')
                            : (variant?.calendar?.main ?? 'ghost'),
                      }),
                      `hover:bg-primary/90 hover:text-primary-foreground size-full p-0 font-normal data-[selected=true]:opacity-100`
                    )}
                  >
                    {callbacks?.yearLabel ? callbacks.yearLabel(y) : y}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

YearPicker.displayName = 'YearPicker'

export { YearPicker }
