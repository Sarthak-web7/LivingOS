import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

// A side panel on the right of the new tab: a title, a close button, and an optional footer
// pinned to its bottom while the rest scrolls. Esc closes it; so does a click outside it,
// unless closeOnOutside is off (Settings turns it off while it holds unsaved changes).
// It takes the focus while open (so typing can't reach the search behind it) and hands it back.
export function Sheet({ title, label, onClose, closeOnOutside = true, footer = null, children }) {
  const panel = useRef(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const before = document.activeElement
    panel.current?.focus()
    const onKey = (e) => e.key === 'Escape' && close.current()
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus()
    }
  }, [])

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => closeOnOutside && e.target === e.currentTarget && onClose()}>
      <aside ref={panel} className="sheet" role="dialog" aria-label={label ?? title} tabIndex={-1}>
        <div className="sheet-body">
          <header className="sheet-head">
            <h2>{title}</h2>
            <button className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={16} strokeWidth={1.75} />
            </button>
          </header>
          {children}
        </div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </aside>
    </div>
  )
}
