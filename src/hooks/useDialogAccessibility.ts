import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Keeps keyboard focus inside an open modal surface, locks background scrolling,
 * and restores focus to the element that opened the surface when it closes.
 */
export function useDialogAccessibility<T extends HTMLElement>(open: boolean) {
  const containerRef = useRef<T>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!open || !container) return

    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const previousOverflow = document.body.style.overflow
    const hadTabIndex = container.hasAttribute('tabindex')

    document.body.style.overflow = 'hidden'
    if (!hadTabIndex) container.setAttribute('tabindex', '-1')

    const getFocusable = () => Array.from(
      container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter(element =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-hidden') !== 'true' &&
      element.getAttribute('tabindex') !== '-1' &&
      element.getClientRects().length > 0,
    )

    const initialTarget = getFocusable()[0] ?? container
    initialTarget.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (focusable.length === 0) {
        event.preventDefault()
        container.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || !container.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !container.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    container.addEventListener('keydown', handleKeyDown)
    return () => {
      container.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (!hadTabIndex) container.removeAttribute('tabindex')
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [open])

  return containerRef
}
