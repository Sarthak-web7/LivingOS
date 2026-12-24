import { useEffect, useRef } from 'react'
import { shortcutOf } from '../shared/shortcuts.js'

const FIELD = 'input, textarea, select, [contenteditable]'
const OVER = '.dialog, .sheet, .popover'

// Runs `does[id]` for the keys `page` has (shared/shortcuts.js). One that returns false had nothing to act on,
// and the key stays Chrome's. A dialog, a panel or a menu takes the keyboard for itself, except a popover
// matching `through`. While you type, and on the bookmarks, only the Alt keys and the list of keys work; the
// search a new tab opens in doesn't count as typing until there's something in it, except for Ctrl+V.
export function useShortcuts(page, does, { through } = {}) {
  const now = useRef(null)
  now.current = does
  useEffect(() => {
    let held = null // the shortcut whose key is down: Chrome mustn't get its repeats either
    const onKey = (e) => {
      if (e.defaultPrevented) return
      const s = shortcutOf(e, page)
      if (!s) return
      if (e.repeat && !s.repeat) return held === s.id && e.preventDefault()
      held = null
      if ([...document.querySelectorAll(OVER)].some((el) => !through || !el.matches(through))) return
      const from = e.target instanceof Element ? e.target : document.body
      const idle = from.matches('.search-input[data-idle]')
      const typing = idle ? s.id === 'paste' : from.closest(FIELD) || from.closest('.bm-row')
      if (typing && !e.altKey && s.id !== 'shortcuts') return
      if (!now.current[s.id] || now.current[s.id](e) === false) return
      held = s.id
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [page, through])
}
