import { Minus, Plus } from 'lucide-react'

// A big number with − / + buttons.
export function Stepper({ value, onChange, step = 1, min = 0, max = Infinity, unit, big = false, label }) {
  const set = (v) => onChange(Math.min(max, Math.max(min, v)))
  return (
    <div className={`stepper ${big ? 'big' : ''}`} role="group" aria-label={label}>
      <button className="icon-btn" onClick={() => set(value - step)} disabled={value <= min} aria-label={`Less ${label ?? ''}`}>
        <Minus size={big ? 20 : 14} strokeWidth={1.5} />
      </button>
      <span className="stepper-value mono" aria-live="polite">
        {value}
        {unit && <span className="stepper-unit">{unit}</span>}
      </span>
      <button className="icon-btn" onClick={() => set(value + step)} disabled={value >= max} aria-label={`More ${label ?? ''}`}>
        <Plus size={big ? 20 : 14} strokeWidth={1.5} />
      </button>
    </div>
  )
}
