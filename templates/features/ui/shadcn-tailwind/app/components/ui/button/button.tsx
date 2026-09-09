'use client'

import { Button as ButtonPrimitive } from '@base-ui/react/button'
import type { VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'

import { cn } from '~/lib/utils'

import { buttonVariants } from './button-variants'

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    isLoading?: boolean
  }

function Button({
  className,
  variant = 'default',
  size = 'default',
  isLoading = false,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading && (
        <output aria-label="Loading" data-icon="inline-start">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        </output>
      )}
      {props.children}
    </ButtonPrimitive>
  )
}

export { Button }
export type { ButtonProps }
