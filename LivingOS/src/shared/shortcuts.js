// Every key the dashboard listens to, listed once. The pages act on them (newtab/useShortcuts.js), and the
// menus, the tooltips and the list of keys (newtab/Shortcuts.jsx) show them, so what's shown is what works.
// An entry is { id, keys, label } and, when it applies, `also` (other keys for it, not listed) and `repeat`
// (holding the key does it again). One without an id is done with the mouse: it's only listed.

export const PAGE_NAMES = { home: 'New tab', plan: 'Plan', time: 'Time' }

const EVERYWHERE = [
  { id: 'new-task', keys: 'Alt+N', label: 'New task' },
  { id: 'timer', keys: 'Alt+R', label: 'Start, pause or resume the timer' },
  { id: 'home', keys: 'Alt+H', label: 'New tab' },
  { id: 'plan', keys: 'Alt+P', label: 'Plan' },
  { id: 'time', keys: 'Alt+T', label: 'Time' },
  { id: 'wallpaper', keys: 'Alt+W', label: 'Next wallpaper' },
  { id: 'customize', keys: 'Alt+C', label: 'Customize' },
  { id: 'settings', keys: 'Alt+S', label: 'Settings' },
  { id: 'undo', keys: 'Ctrl+Z', label: 'Undo', repeat: true },
  { id: 'redo', keys: 'Ctrl+Y', also: ['Ctrl+Shift+Z'], label: 'Redo', repeat: true },
  { id: 'shortcuts', keys: 'Ctrl+/', also: ['?'], label: 'This list' },
  { keys: 'Shift + right-click', label: "Chrome's own menu" },
]

const BY_PAGE = {
  home: [
    { keys: 'Right-click', label: 'What you can do with it' },
    { id: 'copy', keys: 'Ctrl+C', label: 'Copy the task under the mouse' },
    { id: 'cut', keys: 'Ctrl+X', label: 'Cut it' },
    { id: 'paste', keys: 'Ctrl+V', label: 'Paste where the mouse is' },
    { id: 'duplicate', keys: 'Ctrl+D', label: 'Duplicate into the next free time' },
    { id: 'done', keys: 'Ctrl+Enter', label: 'Mark it done' },
    { id: 'delete', keys: 'Del', label: 'Delete it' },
  ],
  plan: [
    { keys: 'Right-click', label: 'What you can do with it' },
    { keys: 'Ctrl + click', label: 'Select several' },
    { keys: 'Ctrl + drag', label: 'Leave a copy' },
    { id: 'select-all', keys: 'Ctrl+A', label: 'Select all' },
    { id: 'copy', keys: 'Ctrl+C', label: 'Copy' },
    { id: 'cut', keys: 'Ctrl+X', label: 'Cut' },
    { id: 'paste', keys: 'Ctrl+V', label: 'Paste where the mouse is' },
    { id: 'duplicate', keys: 'Ctrl+D', label: 'Duplicate into the next free time' },
    { id: 'edit', keys: 'Enter', label: 'Edit' },
    { id: 'done', keys: 'Ctrl+Enter', label: 'Mark done' },
    { id: 'delete', keys: 'Del', also: ['Backspace'], label: 'Delete' },
    { id: 'let-go', keys: 'Esc', label: 'Let go' },
    { id: 'new-task', keys: 'N', label: 'New task' },
    { id: 'today', keys: 'T', label: 'Today' },
    { id: 'day', keys: 'D', label: 'Day' },
    { id: 'week', keys: 'W', label: 'Week' },
    { id: 'prev', keys: '←', label: 'Earlier', repeat: true },
    { id: 'next', keys: '→', label: 'Later', repeat: true },
  ],
  time: [
    { keys: 'Right-click', label: 'What you can do with it' },
    { id: 'today', keys: 'T', label: 'Today' },
    { id: 'day', keys: 'D', label: 'Day' },
    { id: 'week', keys: 'W', label: 'Week' },
    { id: 'month', keys: 'M', label: 'Month' },
    { id: 'year', keys: 'Y', label: 'Year' },
    { id: 'prev', keys: '←', label: 'Earlier', repeat: true },
    { id: 'next', keys: '→', label: 'Later', repeat: true },
  ],
}

export const shortcutsFor = (page) => ({ page: BY_PAGE[page], everywhere: EVERYWHERE })

const NAMED = { del: 'delete', esc: 'escape', '←': 'arrowleft', '→': 'arrowright' }
const SHIFTED = new Set(['?', '/']) // typed with Shift on some keyboards

// Whether the key event `e` is `keys` ('Ctrl+Shift+Z').
function isPress(e, keys) {
  const mods = keys.split('+')
  const name = mods.pop().toLowerCase()
  const key = NAMED[name] ?? name
  if (Boolean(e.ctrlKey || e.metaKey) !== mods.includes('Ctrl') || e.altKey !== mods.includes('Alt')) return false
  if (!SHIFTED.has(key) && e.shiftKey !== mods.includes('Shift')) return false
  const typed = e.key.toLowerCase()
  if (typed === key) return true
  // On a keyboard for another alphabet the key types something else: go by its place.
  return /^[a-z]$/.test(key) && typed.length === 1 && typed > '\x7f' && e.code === `Key${key.toUpperCase()}`
}

// The entry `e` stands for on `page`, or null. On the new tab a plain character is for the search.
export function shortcutOf(e, page) {
  if (page === 'home' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return null
  return [...BY_PAGE[page], ...EVERYWHERE].find((s) => s.id && [s.keys, ...(s.also ?? [])].some((keys) => isPress(e, keys))) ?? null
}

// What to show beside `id` in a menu on `page`: the key that works from any page first, or undefined.
export const keysOf = (id, page) => [...EVERYWHERE, ...BY_PAGE[page]].find((s) => s.id === id)?.keys
