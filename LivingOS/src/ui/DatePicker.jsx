import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { addDays, dayKey, daysUntil, parseKey } from '../shared/dates.js'
import { Popover } from './Popover.jsx'

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// 'Today', 'Tomorrow', 'Fri 25 Dec', 'Mon 4 Jan 2027'
export function dayText(key, today = dayKey()) {
  if (!key) return ''
  const d = daysUntil(key, today)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  const date = parseKey(key)
  const sameYear = date.getFullYear() === parseKey(today).getFullYear()
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

// The next `weekday` (0 Sun … 6 Sat) after today.
function next(today, weekday) {
  const ahead = (weekday - parseKey(today).getDay() + 7) % 7 || 7
  return addDays(today, ahead)
}

export function quickDays(today, kind) {
  if (kind === 'day') {
    return [
      ['Today', today],
      ['Tomorrow', addDays(today, 1)],
      ['Next Monday', next(today, 1)],
    ]
  }
  return [
    ['Tomorrow', addDays(today, 1)],
    ['Friday', next(today, 5)],
    ['In a week', addDays(today, 7)],
    ['In 2 weeks', addDays(today, 14)],
    ['In a month', addDays(today, 30)],
  ]
}

// A month grid, Monday first. Days before `min` can't be picked; days in `marks` get a dot.
export function Calendar({ value, onChange, today = dayKey(), min, marks }) {
  const [month, setMonth] = useState(() => {
    const d = parseKey(value ?? today)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const first = dayKey(month)
  const lead = (month.getDay() + 6) % 7
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead))
  const shift = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  // Follow the picked day when it moves to another month from outside (the planner's arrows).
  const shown = `${month.getFullYear()}-${month.getMonth()}`
  const valueDate = value ? parseKey(value) : null
  const valueMonth = valueDate ? `${valueDate.getFullYear()}-${valueDate.getMonth()}` : shown
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    if (valueMonth !== shown) setMonth(new Date(valueDate.getFullYear(), valueDate.getMonth(), 1))
  }

  return (
    <div className="cal">
      <div className="cal-head">
        <span className="cal-title">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shift(1)}>
          <ChevronRight size={16} strokeWidth={1.75} />
        </button>
      </div>
      <div className="cal-grid" role="grid">
        {WEEK.map((w, i) => (
          <span key={i} className="cal-wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {cells.map((key) => {
          const d = parseKey(key)
          const out = d.getMonth() !== month.getMonth()
          const blocked = min && key < min
          return (
            <button
              type="button"
              key={key}
              className={`cal-day ${out ? 'out' : ''} ${key === today ? 'today' : ''} ${key === value ? 'on' : ''} ${marks?.has(key) ? 'marked' : ''}`}
              disabled={blocked}
              aria-pressed={key === value}
              aria-label={d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
              onClick={() => onChange(key)}
            >
              {d.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// A button that shows a date and opens quick picks plus a calendar.
export function DateButton({ value, onChange, today = dayKey(), kind = 'deadline', placeholder = 'Add date', min, clearable, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const pick = (key) => {
    onChange(key)
    setOpen(false)
  }

  return (
    <>
      <span className={`field-btn-wrap ${className}`}>
        <button type="button" ref={ref} className={`field-btn ${value ? '' : 'is-empty'}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          {value ? dayText(value, today) : placeholder}
        </button>
        {clearable && value && (
          <button type="button" className="icon-btn field-clear" aria-label="Clear" onClick={() => onChange(null)}>
            <X size={14} strokeWidth={1.75} />
          </button>
        )}
      </span>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} className="date-pop" label="Pick a date">
          <div className="date-quick">
            {quickDays(today, kind).map(([label, key]) => (
              <button type="button" key={label} className={`date-quick-row ${key === value ? 'on' : ''}`} onClick={() => pick(key)}>
                <span>{label}</span>
                <span className="muted num small">{parseKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              </button>
            ))}
          </div>
          <Calendar value={value} today={today} min={min} onChange={pick} />
        </Popover>
      )}
    </>
  )
}
