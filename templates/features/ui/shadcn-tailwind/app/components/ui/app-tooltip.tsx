import type { ReactElement } from 'react'

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip'

interface Props {
  message: string
  children: ReactElement
  className?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
}

/**
 * A tooltip component that displays a message when hovered.
 * Use this over the tooltip component from shadcn
 *
 * @param props Component props
 * @param props.message The message to display
 * @param props.children The element to display the tooltip for
 * @param props.className Optional className
 * @param props.side The side of the tooltip
 *
 * @example
 * <AppTooltip message="Hello World">
 *   <Button>Hover Me</Button>
 * </AppTooltip>
 */
export default function AppTooltip({ message, children, className, side = 'top' }: Props) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent className={className} side={side}>
        {message}
      </TooltipContent>
    </Tooltip>
  )
}
