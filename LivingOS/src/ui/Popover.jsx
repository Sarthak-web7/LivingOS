import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// Open popovers, newest last: Esc closes only the newest, and a click inside any popover
// (a date picker opened from another popover) doesn't close the one underneath.
const open = []
let nextId = 0

// A small floating panel next to `anchor` (an element or a DOMRect). Esc and a click outside close it;
// Esc stops there, so a dialog underneath stays open.
// `style` adds to the box (CSS variables, a width); the placement still wins.
export function Popover({ anchor, onClose, children, className = '', side = 'bottom', gap = 6, label, style }) {
  const box = useRef(null)
  const [pos, setPos] = useState(null)

  useLayoutEffect(() => {
    const r = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor
    const el = box.current
    if (!r || !el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const vw = innerWidth
    const vh = innerHeight
    let left
    let top
    if (side === 'right' || side === 'left') {
      left = side === 'right' ? r.right + gap : r.left - w - gap
      if (left + w > vw - 8) left = r.left - w - gap
      if (left < 8) left = Math.min(r.right + gap, vw - w - 8)
      top = Math.min(Math.max(r.top, 8), vh - h - 8)
    } else {
      left = Math.min(Math.max(r.left, 8), vw - w - 8)
      top = r.bottom + gap
      if (top + h > vh - 8 && r.top - h - gap > 8) top = r.top - h - gap
      top = Math.max(8, Math.min(top, vh - h - 8))
    }
    setPos({ left, top })
  }, [anchor, side, gap])

  // One that grows past the bottom of the window (a row opened in it) moves up, so its buttons stay in reach.
  useLayoutEffect(() => {
    const top = Math.max(8, innerHeight - box.current.offsetHeight - 8)
    setPos((p) => (p && p.top > top ? { ...p, top } : p))
  })

  const [id] = useState(() => ++nextId)
  useEffect(() => {
    open.push(id)
    return () => open.splice(open.indexOf(id), 1)
  }, [id])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || open[open.length - 1] !== id) return
      e.stopPropagation()
      e.preventDefault()
      onClose()
    }
    const onDown = (e) => {
      if (box.current?.contains(e.target)) return
      if (open[open.length - 1] !== id && e.target.closest?.('.popover')) return
      if (anchor instanceof Element && anchor.contains(e.target)) return
      onClose()
    }
    addEventListener('keydown', onKey, true)
    addEventListener('pointerdown', onDown, true)
    return () => {
      removeEventListener('keydown', onKey, true)
      removeEventListener('pointerdown', onDown, true)
    }
  }, [anchor, onClose, id])

  return createPortal(
    <div
      ref={box}
      className={`popover ${className}`}
      role="dialog"
      aria-label={label}
      // Off-screen (not hidden) while it measures itself, so an input inside can take focus at once.
      style={{ ...style, ...(pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0, opacity: 0 }) }}
    >
      {children}
    </div>,
    document.body,
  )
}
