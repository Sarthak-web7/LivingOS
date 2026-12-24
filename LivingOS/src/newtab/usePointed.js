import { useEffect, useRef } from 'react'

// What a key acts on where nothing can be picked: the element under the mouse, or the one the keyboard is on
// when that moved last. Returns a function giving { el, y } (y for the time of day under the mouse) or null.
export function usePointed() {
  const last = useRef(null) // { x, y } from the mouse, { el } from the keyboard
  useEffect(() => {
    const onMove = (e) => (last.current = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY })
    const onLeave = () => (last.current = null)
    const onFocus = (e) => {
      if (e.target.matches?.(':focus-visible:not(input, textarea)')) last.current = { el: e.target }
    }
    addEventListener('pointermove', onMove)
    addEventListener('focusin', onFocus)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('focusin', onFocus)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [])
  return () => {
    const { el, x, y } = last.current ?? {}
    if (el) return el === document.activeElement ? { el } : null
    const under = x === undefined ? null : document.elementFromPoint(x, y)
    return under && { el: under, y }
  }
}
