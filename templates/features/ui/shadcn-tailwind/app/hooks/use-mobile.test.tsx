import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { useIsMobile } from './use-mobile'

const originalWidth = window.innerWidth

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: originalWidth, configurable: true })
})

function setWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
}

it('follows the window width across the 768px breakpoint', () => {
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }))
  setWidth(767)

  const { result, unmount } = renderHook(() => useIsMobile())
  expect(result.current).toBe(true)

  setWidth(768)
  act(() => listeners.forEach((listener) => listener()))
  expect(result.current).toBe(false)

  unmount()
  expect(listeners.size).toBe(0)
})
