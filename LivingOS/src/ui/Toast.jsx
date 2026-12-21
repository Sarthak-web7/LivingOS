import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './toast.css'

// A short note at the bottom centre, with at most one action ("Undo"). It goes by itself after `ms`.
// Give it a new `key` to show a new one; the timer starts again.
export function Toast({ message, action, onAction, ms, onDone }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const timer = setTimeout(() => done.current(), ms)
    return () => clearTimeout(timer)
  }, [ms])

  return createPortal(
    <div className="toast" role="status">
      <span className="toast-text">{message}</span>
      {action && (
        <button type="button" className="toast-action" onClick={onAction}>
          {action}
        </button>
      )}
    </div>,
    document.body,
  )
}
