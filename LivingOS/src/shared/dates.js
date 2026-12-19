// Local-date helpers. Days are keyed 'YYYY-MM-DD' in the user's time zone.

export function dayKey(date = new Date()) {
  return new Date(date).toLocaleDateString('en-CA')
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Midnight (ms) of the day that contains `ms`.
export function midnightOf(ms) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// Seconds since local midnight.
export function secOfDay(ms) {
  return Math.round((ms - midnightOf(ms)) / 1000)
}

// '08:30' -> 510 (minutes after midnight)
export function hmToMin(hm) {
  const [h, m] = String(hm).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

// 510 -> '08:30'
export function minToHm(min) {
  const h = Math.floor(min / 60) % 24
  const m = Math.round(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// Whole days from today to `key` (0 = today, 1 = tomorrow, -1 = yesterday).
export function daysUntil(key, today = dayKey()) {
  return Math.round((parseKey(key) - parseKey(today)) / 86400000)
}

// 'Thursday 19 December'
export function longDate(date = new Date()) {
  return new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}

// The Monday-first week that contains `key`, as 7 day keys.
export function weekOf(key) {
  const d = parseKey(key)
  const offset = (d.getDay() + 6) % 7
  const monday = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
