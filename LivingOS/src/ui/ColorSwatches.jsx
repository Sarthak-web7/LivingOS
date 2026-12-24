import { Check } from 'lucide-react'
import { knownColor, TASK_COLORS } from '../shared/colors.js'
import './events.css'

// A row of colours to give a task, the first one meaning none. Arrow keys move between them. `mixed` is for
// several tasks that differ: none is ticked.
export function ColorSwatches({ value: raw, mixed = false, onChange, size = 'md' }) {
  const value = knownColor(raw) // a key from an older palette shows as no colour
  const options = [null, ...TASK_COLORS.map((c) => c.key)]
  const at = Math.max(options.indexOf(value ?? null), 0)

  function onKeyDown(e) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const group = e.currentTarget
    const next = options[(at + step + options.length) % options.length]
    onChange(next)
    requestAnimationFrame(() => group.querySelector('[aria-checked="true"]')?.focus())
  }

  return (
    <div className={`swatches swatches-${size}`} role="radiogroup" aria-label="Colour" onKeyDown={onKeyDown}>
      <button
        type="button"
        role="radio"
        aria-checked={!value && !mixed}
        tabIndex={!value ? 0 : -1}
        className="swatch swatch-none"
        title="No colour"
        aria-label="No colour"
        onClick={() => onChange(null)}
      />
      {TASK_COLORS.map((c) => (
        <button
          type="button"
          key={c.key}
          role="radio"
          aria-checked={value === c.key}
          tabIndex={value === c.key ? 0 : -1}
          className="swatch"
          style={{ '--c': c.hex }}
          title={c.name}
          aria-label={c.name}
          onClick={() => onChange(c.key)}
        >
          {value === c.key && <Check size={size === 'sm' ? 10 : 12} strokeWidth={3} />}
        </button>
      ))}
    </div>
  )
}
