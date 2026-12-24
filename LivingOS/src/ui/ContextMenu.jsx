import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { ColorSwatches } from './ColorSwatches.jsx'
import { Popover } from './Popover.jsx'
import './menu.css'

// Where a right-click menu opens: at the pointer, or under the element when the keyboard asked for it
// (Shift+F10 or the menu key, which carry no pointer position).
export function menuRect(e) {
  if (e.clientX || e.clientY) return new DOMRect(e.clientX, e.clientY, 0, 0)
  return keyRect(e.currentTarget instanceof Element ? e.currentTarget : e.target)
}

export function keyRect(el) {
  const r = el.getBoundingClientRect()
  return new DOMRect(r.left, r.bottom, 0, 0)
}

export const isMenuKey = (e) => e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')

const ITEM = '.ctx-item:not(:disabled)'

// A right-click menu: `items` are rows from shared/menu.js. A row with rows of its own opens them in place,
// under a way back, as the bookmark folders do. `onPick` gets the row picked (for colours, with `arg`) and the
// id of the row it was inside, if any.
// Arrow keys move, → opens and ← goes back.
export function ContextMenu({ items, rect, label, walled, vars, onPick, onClose }) {
  const [inside, setInside] = useState(null) // the id of the row whose rows are showing
  const list = useRef(null)
  const focusOn = useRef(null) // what takes the focus next: a row's selector from the keyboard, else the menu itself
  const width = useRef(0) // the menu keeps its width when a row opens
  const parent = inside && items.find((it) => it.id === inside)
  const rows = parent ? parent.items : items

  useLayoutEffect(() => {
    const row = focusOn.current && list.current.querySelector(focusOn.current)
    ;(row || list.current).focus({ preventScroll: true })
    focusOn.current = null
  }, [inside])

  const enter = (id, keyboard) => {
    width.current = list.current.offsetWidth
    if (keyboard) focusOn.current = '.ctx-item:not(.ctx-back):not(:disabled)'
    setInside(id)
  }
  const back = (keyboard) => {
    if (keyboard) focusOn.current = `[data-id="${inside}"]`
    setInside(null)
  }
  const pick = (it, e) => (it.items ? enter(it.id, e.detail === 0) : onPick(it, inside))

  const onKeyDown = (e) => {
    const stops = [...list.current.querySelectorAll(`${ITEM}, .swatches`)]
    const at = stops.findIndex((el) => el.contains(document.activeElement)) // -1 while the menu itself has it
    const focus = (el) => (el?.matches('.swatches') ? el.querySelector('[tabindex="0"]') : el)?.focus()
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    const aside = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    const colours = document.activeElement.closest('.swatches')
    if (aside && colours) {
      // Only moves here: in a form the arrows pick a colour as they go.
      const all = [...colours.children]
      all[(all.indexOf(document.activeElement) + aside + all.length) % all.length].focus()
    } else if (step && stops.length) {
      focus(stops[at < 0 ? (step > 0 ? 0 : stops.length - 1) : (at + step + stops.length) % stops.length])
    } else if (e.key === 'Home' || e.key === 'End') {
      focus(stops[e.key === 'Home' ? 0 : stops.length - 1])
    } else if (e.key === 'ArrowRight' && document.activeElement.matches('.ctx-item[aria-haspopup]')) {
      enter(document.activeElement.dataset.id, true)
    } else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && inside) {
      back(true)
    } else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <Popover anchor={rect} gap={0} label={label} className={`ctx${walled ? ' walled' : ''}`} style={vars} onClose={onClose}>
      <div className="ctx-list" role="menu" aria-label={parent?.label ?? label} tabIndex={-1} ref={list} style={inside ? { minWidth: width.current } : undefined} onKeyDownCapture={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
        {parent && (
          <>
            <button type="button" role="menuitem" className="ctx-item ctx-back" onClick={(e) => back(e.detail === 0)}>
              <ChevronLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              {parent.label}
            </button>
            <div className="ctx-sep" role="separator" />
          </>
        )}
        {rows.map((it, i) => {
          if (it.sep) return <div key={`sep${i}`} className="ctx-sep" role="separator" />
          if (it.swatches) return <ColorSwatches key={it.id} size="sm" value={it.value} mixed={it.value === undefined} onChange={(arg) => onPick({ ...it, arg })} />
          return (
            <button
              key={`${it.id} ${it.arg ?? ''}`}
              type="button"
              role={it.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={it.checked}
              aria-haspopup={it.items ? 'menu' : undefined}
              className="ctx-item"
              data-id={it.id}
              data-arg={it.arg}
              disabled={it.disabled}
              onClick={(e) => pick(it, e)}
            >
              <span className="ctx-label">{it.label}</span>
              {it.checked && <Check size={14} strokeWidth={2} aria-hidden="true" />}
              {it.keys && <span className="ctx-keys">{it.keys}</span>}
              {it.items && <ChevronRight className="ctx-more" size={14} strokeWidth={1.75} aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </Popover>
  )
}
