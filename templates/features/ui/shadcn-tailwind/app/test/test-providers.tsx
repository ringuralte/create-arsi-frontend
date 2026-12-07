import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { Toaster } from '~/components/ui/sonner'
import { TooltipProvider } from '~/components/ui/tooltip'

/**
 * `AppProviders` for tests, without next-themes: components read its default context, and
 * tests do not depend on the system color scheme. The toaster is mounted so toasts can be
 * asserted on.
 */
export function TestProviders({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      {children}
      <Toaster />
    </TooltipProvider>
  )
}

/** Called after each test: Sonner's store is module-global, so a toast would outlive its test. */
export function resetUiState() {
  toast.dismiss()
}
