import { format, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import * as React from 'react'
import type { MonthChangeEventHandler } from 'react-day-picker'
import { DayPicker, getDefaultClassNames } from 'react-day-picker'

import { Button, buttonVariants } from '~/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { cn } from '~/lib/utils'

import { MonthPicker } from './month-picker'

type DayPickerComponents = NonNullable<React.ComponentProps<typeof DayPicker>['components']>
type MonthCaptionProps = React.ComponentProps<NonNullable<DayPickerComponents['MonthCaption']>>
type MonthButtonProps = React.ComponentProps<NonNullable<DayPickerComponents['NextMonthButton']>>

const MIN_CALENDAR_DATE = new Date('2015-01-01')

const AppCalendarContext = React.createContext<{
  openMonthPicker: () => void
} | null>(null)

function useAppCalendarContext() {
  const context = React.use(AppCalendarContext)
  if (!context) throw new Error('AppCalendar components must be rendered inside AppCalendar.')

  return context
}

function AppCalendarMonthCaption({ calendarMonth, ...props }: MonthCaptionProps) {
  const { openMonthPicker } = useAppCalendarContext()
  const defaultClassNames = getDefaultClassNames()

  return (
    <div
      {...props}
      className={cn(
        `
          flex h-7 w-full cursor-pointer items-center justify-center rounded-md
          px-7
        `,
        defaultClassNames.month_caption
      )}
    >
      <button
        type="button"
        className={cn('h-full w-full rounded-sm text-sm font-medium focus-visible:outline-2')}
        onClick={openMonthPicker}
        aria-label={`Choose month, ${format(calendarMonth.date, 'MMMM yyyy')}`}
      >
        {format(calendarMonth.date, 'MMMM yyyy')}
      </button>
    </div>
  )
}

function AppCalendarNextMonthButton(props: MonthButtonProps) {
  return (
    <Button {...props}>
      <ChevronRight className="size-4" />
    </Button>
  )
}

function AppCalendarPreviousMonthButton(props: MonthButtonProps) {
  return (
    <Button {...props}>
      <ChevronLeft className="size-4" />
    </Button>
  )
}

interface Props {
  date: string | null
  setDate: (date: string | null) => void
  buttonClassName?: string
  className?: string
  variant?: 'link'
  closeSheet?: () => void
}

export default function AppCalendar({
  date,
  setDate,
  className,
  buttonClassName,
  variant,
  closeSheet,
}: Props) {
  const [today] = React.useState(() => {
    return new Date()
  })
  const [openCalendar, setOpenCalendar] = React.useState(false)
  const [month, setMonth] = React.useState<Date>(() => {
    return date ? parseISO(date) : new Date()
  })
  const [mode, setMode] = React.useState<'month' | 'date'>('date')

  const calendarDate = date ? parseISO(date) : today

  const defaultClassNames = getDefaultClassNames()
  const contextValue = React.useMemo(() => {
    return {
      openMonthPicker: () => {
        setMode('month')
      },
    }
  }, [])

  const handleMonthChange: MonthChangeEventHandler = (month) => {
    setMonth(month)
    if (mode === 'month') {
      setMode('date')
    }
  }

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      const formattedDate = format(date, 'yyyy-MM-dd')
      setDate(formattedDate)
    } else {
      setDate(null)
    }
    setOpenCalendar(false)
    closeSheet?.()
  }

  const handleOpenChange = (open: boolean) => {
    setOpenCalendar(open)
    if (open) {
      setMonth(calendarDate)
    }
  }

  return (
    <AppCalendarContext value={contextValue}>
      <Popover modal={true} open={openCalendar} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          render={
            <Button
              variant={variant ? 'link' : 'outline'}
              className={cn(
                `
                  h-5/6 w-full justify-center text-left text-xs font-normal
                  text-black
                `,
                !date && 'text-muted-foreground',
                buttonClassName
              )}
            >
              {calendarDate ? (
                <>
                  <span
                    className={`
                          hidden
                          lg:block
                        `}
                  >
                    {format(calendarDate, 'do MMMM yyyy')}
                  </span>
                  <span className="lg:hidden">{format(calendarDate, 'do MMM yyyy')}</span>
                </>
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          }
        />
        <PopoverContent className="w-full p-0">
          {mode === 'date' ? (
            <DayPicker
              // navLayout="around"
              showOutsideDays={false}
              mode="single"
              selected={calendarDate}
              onSelect={handleDateSelect}
              month={month}
              modifiers={{
                disabled: [{ before: MIN_CALENDAR_DATE }, { after: today }],
              }}
              onMonthChange={handleMonthChange}
              className={cn('p-1', className)}
              classNames={{
                months: 'flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0',
                month: 'space-y-4 flex flex-col w-full',
                caption_label: 'text-sm font-medium',
                nav: cn(
                  `
                        pointer-events-none absolute inset-x-0 top-0 flex w-full
                        items-center justify-between gap-1
                      `,
                  defaultClassNames.nav
                ),
                button_previous: cn(
                  buttonVariants({ variant: 'outline' }),
                  `
                        pointer-events-auto m-1 size-7 bg-transparent p-0
                        text-black select-none
                        aria-disabled:opacity-50
                      `,
                  defaultClassNames.button_previous
                ),
                button_next: cn(
                  buttonVariants({ variant: 'outline' }),
                  `
                        pointer-events-auto m-1 size-7 bg-transparent p-0
                        text-black select-none
                        aria-disabled:opacity-50
                      `,
                  defaultClassNames.button_next
                ),
                month_caption: cn(
                  `
                        flex h-[--cell-size] w-full items-center justify-center
                        px-[--cell-size]
                      `,
                  defaultClassNames.month_caption
                ),
                month_grid: 'w-full border-collapse space-y-1',
                weekdays: 'flex',
                weekday: 'text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]',
                week: 'flex w-full mt-2',
                day: 'h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20',
                day_button: cn(
                  buttonVariants({ variant: 'ghost' }),
                  `
                        size-9 p-0 font-normal
                        aria-selected:opacity-100
                      `
                ),
                range_end: 'day-range-end',
                selected:
                  'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-md',
                today: 'bg-accent text-accent-foreground',
                outside:
                  'day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30',
                disabled: 'text-muted-foreground opacity-50',
                range_middle: 'aria-selected:bg-accent aria-selected:text-accent-foreground',
                hidden: 'invisible',
              }}
              components={{
                MonthCaption: AppCalendarMonthCaption,
                NextMonthButton: AppCalendarNextMonthButton,
                PreviousMonthButton: AppCalendarPreviousMonthButton,
              }}
            />
          ) : (
            <MonthPicker selectedMonth={month} onMonthSelect={handleMonthChange} />
          )}
        </PopoverContent>
      </Popover>
    </AppCalendarContext>
  )
}
