import { useState } from 'react'

/**
 * Hook for managing a boolean state and its toggling.
 *
 * `toggle(true)` and `toggle(false)` set the value, so it works as a dialog's `onOpenChange`.
 * Anything else, such as no argument or the event from `onClick={toggle}`, flips it.
 * @returns An object containing the current state and a function to toggle it.
 * @example
 * const { isOpen, toggle } = useBoolean()
 * <Dialog open={isOpen} onOpenChange={toggle} />
 */
export function useBoolean() {
  const [isOpen, setIsOpen] = useState(false)

  const toggle = (open?: unknown) => {
    if (typeof open === 'boolean') {
      setIsOpen(open)
    } else {
      setIsOpen((prev) => !prev)
    }
  }

  return { isOpen, toggle }
}

export default useBoolean
