import { act, renderHook } from '@testing-library/react'
import type { MouseEvent } from 'react'
import { expect, it } from 'vitest'

import { useBoolean } from './use-boolean'

it('sets the value when given a boolean', () => {
  const { result } = renderHook(() => useBoolean())

  act(() => result.current.toggle(false))
  expect(result.current.isOpen).toBe(false)

  act(() => result.current.toggle(true))
  act(() => result.current.toggle(true))
  expect(result.current.isOpen).toBe(true)

  // An onOpenChange(false) from a dialog the user just closed must close it, not flip it.
  act(() => result.current.toggle(false))
  expect(result.current.isOpen).toBe(false)
})

it('flips the value when called with no boolean, such as from onClick', () => {
  const { result } = renderHook(() => useBoolean())

  act(() => result.current.toggle())
  expect(result.current.isOpen).toBe(true)

  act(() => result.current.toggle({} as MouseEvent))
  expect(result.current.isOpen).toBe(false)
})
