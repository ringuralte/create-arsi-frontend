import type { ReactNode } from 'react'

/** `AppProviders` for tests. Add providers here as you add them to `AppProviders`. */
export function TestProviders({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/** Called after each test. Reset module-global UI state (toasts, dialogs) here. */
export function resetUiState() {}
