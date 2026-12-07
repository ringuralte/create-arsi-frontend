import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications, notifications } from '@mantine/notifications'
import type { ReactNode } from 'react'

import { theme } from '~/lib/theme'

/**
 * `AppProviders` for tests. `env="test"` turns off Mantine's transitions and portals, so a
 * modal or dropdown renders in place and at once. Modals and notifications are mounted as in
 * the app, so confirm dialogs and toasts can be asserted on.
 */
export function TestProviders({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={theme} env="test">
      <ModalsProvider>
        <Notifications />
        {children}
      </ModalsProvider>
    </MantineProvider>
  )
}

/** Called after each test: the notifications store outlives a render. */
export function resetUiState() {
  notifications.clean()
}
