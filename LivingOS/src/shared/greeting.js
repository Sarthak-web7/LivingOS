// The line above the search on the new tab: a few lines for each part of the day, a few that fit
// any time, and today's weekday, picked fresh for each tab. A template holds "{name}"; without a
// name its ", {name}" drops out, and lines that are only the name leave the pool.

const LINES = {
  night: ['Hello, night owl', 'Up late, {name}?', 'Burning the midnight oil, {name}?', 'Still going, {name}?'],
  early: ['Early start, {name}', 'Good morning, {name}', 'Up early, {name}?'],
  morning: ['Good morning, {name}', 'Morning, {name}', 'Ready for today, {name}?'],
  afternoon: ['Good afternoon, {name}', 'Afternoon, {name}', 'Back at it, {name}', 'How’s the day going, {name}?'],
  evening: ['Good evening, {name}', 'Evening, {name}', 'How was your day, {name}?', 'Winding down, {name}?'],
}
const ANY_TIME = ['Welcome back, {name}', 'Hey there, {name}', '{name} returns!']
const WEEKDAY_PARTS = ['early', 'morning', 'afternoon']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const LAST_KEY = 'livingos.greeting' // the line shown last, so the next tab says something else

// The last line, kept in localStorage. A big uploaded photo can fill it, and a failed read or
// write must never take the new tab down with it.
export function readLast(store) {
  try {
    return store.getItem(LAST_KEY)
  } catch {
    return null
  }
}

export function writeLast(store, line) {
  try {
    store.setItem(LAST_KEY, line)
  } catch {
    // The next tab may repeat this line; nothing worse.
  }
}

export function partOfDay(now) {
  const h = new Date(now).getHours()
  if (h < 5 || h >= 22) return 'night'
  if (h < 8) return 'early'
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}

// A line that can't stand without the name ("{name} returns!").
export function needsName(template) {
  return template.includes('{name}') && !template.includes(', {name}')
}

export function greetingPool(now, named) {
  const part = partOfDay(now)
  const pool = [...LINES[part]]
  if (part !== 'night') pool.push(...ANY_TIME)
  if (WEEKDAY_PARTS.includes(part)) pool.push(`Happy ${WEEKDAYS[new Date(now).getDay()]}, {name}`)
  return named ? pool : pool.filter((t) => !needsName(t))
}

// One template for this tab, never the one shown last (unless it's the only one there is).
export function pickGreeting({ now, name, last = null, rand = Math.random }) {
  const pool = greetingPool(now, Boolean((name || '').trim()))
  const fresh = pool.filter((t) => t !== last)
  const from = fresh.length ? fresh : pool
  return from[Math.floor(rand() * from.length)]
}

// Whether a tab's line ({ part, line }) still fits: same part of the day, and still in today's pool,
// so the name is there if the line can't do without it, and a tab woken from sleep on Saturday
// doesn't keep "Happy Friday".
export function keepsGreeting(held, now, name) {
  return held.part === partOfDay(now) && greetingPool(now, Boolean((name || '').trim())).includes(held.line)
}

export function fillGreeting(template, name) {
  const n = (name || '').trim()
  return n ? template.replace('{name}', n) : template.replace(', {name}', '')
}
