import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

const FOCUSABLE = 'button:not([disabled]), input, textarea, select, [href], [tabindex]:not([tabindex="-1"])'

// A dialog in three parts: a header naming it, a body, and a footer with its actions.
// Esc and a click outside close it (an open popover takes Esc first). Tab stays inside,
// and focus goes back where it was when the dialog closes.
export function Dialog({ title, label, onClose, footer, className = '', children }) {
  const panel = useRef(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const before = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className={`dialog ${className}`} role="dialog" aria-modal="true" aria-label={label ?? title}>
        <header className="dialog-head">
          <h2 className="dialog-name">{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.75} />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </div>
  )
}
