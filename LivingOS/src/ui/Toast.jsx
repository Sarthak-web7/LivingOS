import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import './toast.css'

let closeLast = null // closes the note on show: there's one at a time, from whichever part of the page

// A short note at the bottom centre, with at most one action ("Undo"). It goes by itself after `ms`.
// Give it a new `key` to show a new one; the timer starts again. A new one closes the one before it, so Ctrl+Z is
// always for the last thing done.
export function Toast({ message, action, onAction, ms, onDone }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const close = () => done.current()
    closeLast?.()
    closeLast = close
    return () => {
      if (closeLast === close) closeLast = null
    }
  }, [])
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
