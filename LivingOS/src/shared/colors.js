// Colours you can give a task, as you'd give an event a colour in a calendar.
// Tuned for the dark page: each one is light enough to read as a tint and as a thin bar.
export const TASK_COLORS = [
  { key: 'red', name: 'Red', hex: '#ef7a6f' },
  { key: 'orange', name: 'Orange', hex: '#f09e5c' },
  { key: 'yellow', name: 'Yellow', hex: '#e3c65e' },
  { key: 'green', name: 'Green', hex: '#7cc58c' },
  { key: 'teal', name: 'Teal', hex: '#52c2b8' },
  { key: 'blue', name: 'Blue', hex: '#71a6f3' },
  { key: 'purple', name: 'Purple', hex: '#a68ef1' },
  { key: 'pink', name: 'Pink', hex: '#e989c0' },
]

const BY_KEY = new Map(TASK_COLORS.map((c) => [c.key, c]))

// The key itself if it is one of the palette's colours, else null (no colour).
export function knownColor(key) {
  return BY_KEY.has(key) ? key : null
}

export function colorHex(key) {
  return BY_KEY.get(key)?.hex ?? null
}

// The colour you last gave a task with this tag, so the next one with the tag matches it.
export function tagColor(tasks, tag) {
  if (!tag) return null
  let best = null
  for (const t of tasks) {
    if (t.tag !== tag || !BY_KEY.has(t.color)) continue
    if (!best || (t.createdAt ?? 0) > (best.createdAt ?? 0)) best = t
  }
  return best?.color ?? null
}
