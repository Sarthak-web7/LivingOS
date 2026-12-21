// Day records ('day:YYYY-MM-DD'): read-modify-write, and writing counted spans into them.
// Call the writers only from inside run().
import { dayKey, midnightOf } from '../shared/dates.js'
import { dayStoreKey, normalizeDay } from '../shared/store.js'

export async function updateDay(change, key = dayKey()) {
  const storeKey = dayStoreKey(key)
  const result = await chrome.storage.local.get(storeKey)
  const day = normalizeDay(result[storeKey])
  change(day)
  await chrome.storage.local.set({ [storeKey]: day })
  return day
}

const nextMidnight = (ms) => {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
}

// [from, to) cut at each local midnight it crosses.
export function splitAtMidnight(from, to) {
  const pieces = []
  for (let a = from; a < to; ) {
    const b = Math.min(to, nextMidnight(a))
    pieces.push([a, b])
    a = b
  }
  return pieces
}

// Adds [startMs, endMs) of `kind` to the day's segments, placed by its start. Both ends lie in one
// local day (`endMs` may be the next midnight). It merges with the last segment of the same kind
// when that one touches it, so a span written late, for time that came earlier, stands alone.
// Returns the seconds added. Seconds are the clock's whole seconds the span crosses into, so spans
// a fraction of a second long, one after another, add up to exactly the time they cover.
export function addSegment(day, startMs, endMs, kind) {
  const midnight = midnightOf(startMs)
  const start = Math.floor((startMs - midnight) / 1000)
  const end = Math.min(Math.floor((endMs - midnight) / 1000), 86400)
  if (end - start < 1) return 0
  const same = [...day.segs].reverse().find((s) => s[2] === kind)
  if (same && same[1] >= start - 2 && same[1] <= end) {
    same[1] = end
  } else {
    day.segs.push([start, end, kind])
  }
  return end - start
}

const productive = (kind) => kind === 'f' || kind === 'm'

// Writes counted time in one storage write:
//   spans: { from, to, kind: 'f'|'m'|'d'|'n', taskId? } into the days' segments, and productive ones
//          into day.tasks (and day.byYou for 'm'), the all-time taskTime and lastWorked.
//   sites: { from, to, host } into day.sites, the per-site stopwatch.
export async function writeSpans(spans, sites = []) {
  const pieces = []
  for (const s of spans) for (const [from, to] of splitAtMidnight(s.from, s.to)) pieces.push({ ...s, from, to, key: dayStoreKey(dayKey(from)) })
  const sitePieces = []
  for (const s of sites) for (const [from, to] of splitAtMidnight(s.from, s.to)) sitePieces.push({ ...s, from, to, key: dayStoreKey(dayKey(from)) })
  if (!pieces.length && !sitePieces.length) return

  const keys = [...new Set([...pieces, ...sitePieces].map((p) => p.key))]
  const got = await chrome.storage.local.get([...keys, 'taskTime', 'lastWorked'])
  const days = Object.fromEntries(keys.map((k) => [k, normalizeDay(got[k])]))
  const taskTime = { ...(got.taskTime ?? {}) }
  const lastWorked = { ...(got.lastWorked ?? {}) }
  let worked = false

  for (const p of pieces) {
    const day = days[p.key]
    const seconds = addSegment(day, p.from, p.to, p.kind)
    if (!productive(p.kind) || !p.taskId) continue
    worked = true
    day.tasks[p.taskId] = (day.tasks[p.taskId] ?? 0) + seconds
    if (p.kind === 'm') day.byYou[p.taskId] = (day.byYou[p.taskId] ?? 0) + seconds
    taskTime[p.taskId] = (taskTime[p.taskId] ?? 0) + seconds
    lastWorked[p.taskId] = Math.max(lastWorked[p.taskId] ?? 0, p.to)
  }
  for (const p of sitePieces) {
    const seconds = Math.floor(p.to / 1000) - Math.floor(p.from / 1000)
    if (seconds > 0) days[p.key].sites[p.host] = (days[p.key].sites[p.host] ?? 0) + seconds
  }

  await chrome.storage.local.set(worked ? { ...days, taskTime, lastWorked } : days)
}
