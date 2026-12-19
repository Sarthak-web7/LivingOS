import { useEffect, useRef, useState } from 'react'
import { daysUntil } from '../shared/dates.js'
import { addTask, parseQuickAdd } from '../shared/tasks.js'
import '../ui/quickadd.css'

// One line that turns '45m', 'tomorrow', 'due fri' and '#physics' into chips as you type.
export function QuickAddInput({ onAdded, onCancel, autoFocus = true, compact = false }) {
  const [text, setText] = useState('')
  const input = useRef(null)
  const { fields, tokens } = parseQuickAdd(text)

  useEffect(() => {
    if (autoFocus) input.current?.focus()
  }, [autoFocus])

  async function submit() {
    if (!fields.title) return
    const task = await addTask(fields)
    setText('')
    onAdded?.(task)
  }

  return (
    <div className={`quickadd ${compact ? 'compact' : ''}`}>
      <input
        ref={input}
        className="quickadd-input"
        value={text}
        placeholder={compact ? 'Add a task…  45m · tomorrow · #tag' : 'Add a task…   45m · tomorrow · due fri · #physics'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit()
          if (e.key === 'Escape') onCancel?.()
        }}
        aria-label="New task"
      />
      <div className="quickadd-chips">
        {tokens.map((t) => (
          <span key={t.kind} className={`chip ${t.kind === 'due' && daysUntil(t.value) <= 2 ? 'amber-c' : ''}`}>
            {t.label}
          </span>
        ))}
        <span className="quickadd-hint">
          <span className="kbd">Enter</span> add
          {onCancel && (
            <>
              {' '}
              <span className="kbd">Esc</span> close
            </>
          )}
        </span>
      </div>
    </div>
  )
}

export function QuickAddOverlay({ onClose }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="overlay-sheet" role="dialog" aria-label="Add a task">
        <QuickAddInput onAdded={onClose} onCancel={onClose} />
      </div>
    </div>
  )
}
