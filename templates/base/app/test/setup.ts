// Component tests only (*.test.tsx, jsdom). See vitest.config.ts.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

import { assertNoUnhandledRequests } from './fetch'
import { resetUiState } from './test-providers'

// Vitest globals are off, so Testing Library cannot register its own cleanup. Toast and
// notification stores are module-global, so one test's toasts would show in the next.
afterEach(() => {
  cleanup()
  resetUiState()
  assertNoUnhandledRequests()
})

// jsdom gaps that Mantine, Base UI, next-themes and Sonner reach for while rendering.

// jsdom's getComputedStyle does not implement the pseudo-element argument some components pass.
const getComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = (element) => getComputedStyle(element)
window.HTMLElement.prototype.scrollIntoView = () => {}

if (!window.matchMedia) {
  window.matchMedia = (query) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) satisfies MediaQueryList
}

if (!('ResizeObserver' in window)) {
  Object.assign(window, {
    ResizeObserver: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  })
}

// Mantine's autosize Textarea listens on document.fonts for font loads.
if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', { value: new EventTarget(), configurable: true })
}
