import { useEffect, useRef, useState } from 'react'

// A button you hold down for `seconds`. Letting go early drains it.
// Works with the mouse, touch, and Space or Enter held on the keyboard.
export function HoldButton({ seconds, onComplete, children, doneLabel, disabled, icon = null, className = '' }) {
  const [progress, setProgress] = useState(0)
  const holding = useRef(false)
  const value = useRef(0)
  const done = useRef(false)
  const frame = useRef(0)
  const last = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function tick(t) {
    const dt = last.current ? (t - last.current) / 1000 : 0
    last.current = t
    const rate = holding.current ? 1 / seconds : -3 / seconds
    value.current = Math.min(1, Math.max(0, value.current + rate * dt))
    setProgress(value.current)
    if (value.current >= 1 && !done.current) {
      done.current = true
      holding.current = false
      onComplete?.()
      return
    }
    if (holding.current || value.current > 0) frame.current = requestAnimationFrame(tick)
    else last.current = 0
  }

  function press() {
    if (disabled || done.current) return
    holding.current = true
    cancelAnimationFrame(frame.current)
    last.current = 0
    frame.current = requestAnimationFrame(tick)
  }

  function release() {
    if (!holding.current) return
    holding.current = false
    cancelAnimationFrame(frame.current)
    last.current = 0
    frame.current = requestAnimationFrame(tick)
  }

  const label = done.current && doneLabel ? doneLabel : children
  const clip = `inset(0 ${(1 - progress) * 100}% 0 0)`

  return (
    <button
      type="button"
      className={`hold ${className}`}
      disabled={disabled}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        press()
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          press()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release()
      }}
      onBlur={release}
      aria-label={typeof children === 'string' ? `${children}, hold for ${seconds} seconds` : undefined}
    >
      <span className="hold-face">
        {icon}
        {label}
      </span>
      <span className="hold-face hold-fill" style={{ clipPath: clip }} aria-hidden="true">
        {icon}
        {label}
      </span>
    </button>
  )
}
