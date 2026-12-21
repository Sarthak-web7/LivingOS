import { useLayoutEffect, useRef } from 'react'
import { Popover } from '../ui/Popover.jsx'

// Where a right-click menu opens: at the pointer, or under the element when the keyboard asked for it
// (Shift+F10 or the menu key, which carry no pointer position).
export function menuRect(e) {
  if (e && (e.clientX || e.clientY)) return new DOMRect(e.clientX, e.clientY, 0, 0)
  return keyRect(e?.currentTarget)
}

export function keyRect(el) {
  const r = el.getBoundingClientRect()
  return new DOMRect(r.left, r.bottom, 0, 0)
}

export const isMenuKey = (e) => e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')

// The right-click menu: rows from menuFor(), with {sep:true} drawn as thin lines.
export function BookmarkContextMenu({ items, rect, walled, vars, onPick, onClose }) {
  const listRef = useRef(null)

  useLayoutEffect(() => {
    listRef.current?.querySelector('.bm-ctx-item:not(:disabled)')?.focus({ preventScroll: true })
  }, [])

  const onKeyDown = (e) => {
    const all = [...listRef.current.querySelectorAll('.bm-ctx-item:not(:disabled)')]
    const at = all.indexOf(document.activeElement)
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step && all.length) {
      e.preventDefault()
      all[at < 0 ? 0 : (at + step + all.length) % all.length].focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      all[e.key === 'Home' ? 0 : all.length - 1]?.focus()
    }
  }

  return (
    <Popover anchor={rect} gap={0} label="Bookmark actions" className={`bm-ctx${walled ? ' walled' : ''}`} style={vars} onClose={onClose}>
      <div className="bm-ctx-list" role="menu" ref={listRef} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
        {items.map((it, i) =>
          it.sep ? (
            <div key={`sep${i}`} className="bm-ctx-sep" role="separator" />
          ) : (
            <button key={it.id} type="button" role="menuitem" className="bm-ctx-item" data-id={it.id} disabled={it.disabled} onClick={() => onPick(it.id)}>
              {it.label}
            </button>
          ),
        )}
      </div>
    </Popover>
  )
}
