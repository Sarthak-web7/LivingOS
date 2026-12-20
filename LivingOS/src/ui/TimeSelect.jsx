import { useEffect, useRef, useState } from 'react'
import { minLabel, SNAP } from '../shared/plan.js'
import { Popover } from './Popover.jsx'

// '45 min', '1 hr', '1.5 hrs'
export function spanText(min) {
  if (min < 60) return `${min} min`
  const h = Math.round((min / 60) * 100) / 100
  return `${h} ${h === 1 ? 'hr' : 'hrs'}`
}

// A time in 15-minute steps, picked from a list as in a calendar. With `after`, it is an end time:
// the list starts after `after` and each row says how long that makes the block.
export function TimeButton({ value, onChange, after = null, placeholder = 'Add time', className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const list = useRef(null)

  const options = []
  if (after === null) for (let m = 0; m < 24 * 60; m += SNAP) options.push(m)
  else for (let m = after + SNAP; m <= 24 * 60; m += SNAP) options.push(m)

  useEffect(() => {
    if (!open) return
    const el = list.current?.querySelector('.on') ?? list.current?.querySelector(`[data-min="${after === null ? 8 * 60 : after + 60}"]`)
    el?.scrollIntoView({ block: 'center' })
  }, [open, after])

  return (
    <>
      <button type="button" ref={ref} className={`field-btn num ${value === null ? 'is-empty' : ''} ${className}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        {value === null ? placeholder : minLabel(value)}
      </button>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} className="time-pop" label={after === null ? 'Start time' : 'End time'}>
          <ul ref={list} className="time-list" role="listbox">
            {options.map((m) => (
              <li key={m}>
                <button
                  type="button"
                  data-min={m}
                  role="option"
                  aria-selected={m === value}
                  className={`time-opt ${m === value ? 'on' : ''}`}
                  onClick={() => {
                    onChange(m)
                    setOpen(false)
                  }}
                >
                  <span className="num">{minLabel(m)}</span>
                  {after !== null && <span className="muted small">{spanText(m - after)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </>
  )
}
