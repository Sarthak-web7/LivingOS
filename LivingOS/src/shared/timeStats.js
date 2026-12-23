// The Time page's numbers, worked out from day records (store.js) and tasks. Pure: no storage, no page.
// A record is null on a day nothing was kept (no data), which is not the same as a day of zeros.
// Times inside a day are seconds after midnight.
import { addDays, dayKey, hmToMin, parseKey, weekOf } from './dates.js'
import { duration } from './format.js'
import { countsOn, plannedSeconds } from './plan.js'

export const RANGES = ['day', 'week', 'month', 'year']

const isFocus = (k) => k === 'f' || k === 'm'

// ---------- Ranges ----------

// The day keys a range covers around `anchor`: the day, its Monday-first week, its month or its year.
export function rangeKeys(range, anchor) {
  if (range === 'day') return [anchor]
  if (range === 'week') return weekOf(anchor)
  const d = parseKey(anchor)
  const y = d.getFullYear()
  const from = range === 'month' ? new Date(y, d.getMonth(), 1) : new Date(y, 0, 1)
  const to = dayKey(range === 'month' ? new Date(y, d.getMonth() + 1, 1) : new Date(y + 1, 0, 1))
  const keys = []
  for (let k = dayKey(from); k < to; k = addDays(k, 1)) keys.push(k)
  return keys
}

// The anchor `n` ranges before (negative) or after: a month or a year moves to its first day.
export function shiftAnchor(range, anchor, n) {
  if (range === 'day') return addDays(anchor, n)
  if (range === 'week') return addDays(anchor, 7 * n)
  const d = parseKey(anchor)
  if (range === 'month') return dayKey(new Date(d.getFullYear(), d.getMonth() + n, 1))
  return dayKey(new Date(d.getFullYear() + n, 0, 1))
}

// 'Tuesday 22 December', '15 – 21 December', '29 Dec – 4 Jan 2027', 'December 2026', '2026'.
// The year shows on a day or week outside the current one.
export function rangeTitle(range, anchor, today) {
  const d = parseKey(anchor)
  const year = (date) => (date.getFullYear() !== parseKey(today).getFullYear() ? { year: 'numeric' } : {})
  if (range === 'day') return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...year(d) })
  if (range === 'week') {
    const keys = weekOf(anchor)
    const a = parseKey(keys[0])
    const b = parseKey(keys[6])
    if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...year(b) })}`
    return `${a.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${b.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...year(b) })}`
  }
  if (range === 'month') return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  return String(d.getFullYear())
}

// A month or a year as Monday-first weeks of 7 day keys, null on the days outside it.
export function weeksOf(range, anchor) {
  const keys = rangeKeys(range, anchor)
  const cells = [...Array((parseKey(keys[0]).getDay() + 6) % 7).fill(null), ...keys]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

// ---------- One day ----------

// Seconds of each kind inside [from, to).
export function kindsWithin(segs, from = 0, to = 86400) {
  const out = { f: 0, m: 0, d: 0, n: 0 }
  for (const [a, b, k] of segs) {
    const s = Math.max(a, from)
    const e = Math.min(b, to)
    if (e > s) out[k] += e - s
  }
  return out
}

// Everything tracked in a record, of any kind.
export function trackedSeconds(record) {
  return record ? record.segs.reduce((s, [a, b]) => s + (b - a), 0) : 0
}

// The tasks planned for `key`: how many, how many done, the Top ones (priority 1), and their planned seconds.
export function dayPlan(tasks, key) {
  const list = tasks.filter((t) => countsOn(t) === key)
  const top = list.filter((t) => t.priority === 1)
  return {
    count: list.length,
    done: list.filter((t) => t.done).length,
    top: top.length,
    topDone: top.filter((t) => t.done).length,
    planned: list.reduce((s, t) => s + plannedSeconds(t), 0),
  }
}

// Whether a day went to plan: distraction within the budget and every task planned for it done.
// Null for a day with nothing tracked.
export function onTrack(record, plan, budgetSec) {
  if (!trackedSeconds(record)) return null
  return kindsWithin(record.segs).d <= budgetSec && plan.done === plan.count
}

// Segments ready to draw: in order, with ones of a kind less than `gap` seconds apart joined.
export function joinSegs(segs, gap = 60) {
  const out = []
  for (const [a, b, k] of [...segs].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1]
    if (last && last[2] === k && a - last[1] <= gap) last[1] = Math.max(last[1], b)
    else out.push([a, b, k])
  }
  return out
}

// The hours a day's timeline spans: your day, widened to take in productive or distracted time and
// planned blocks (`blocks` in minutes) outside it. Other browsing doesn't widen it.
export function dayHours(segs, blocks, { dayStart, dayEnd }) {
  let first = Math.floor(hmToMin(dayStart) / 60)
  let last = Math.ceil(hmToMin(dayEnd) / 60)
  for (const [a, b, k] of segs) {
    if (k === 'n') continue
    first = Math.min(first, Math.floor(a / 3600))
    last = Math.max(last, Math.ceil(b / 3600))
  }
  for (const b of blocks) {
    first = Math.min(first, Math.floor(b.start / 60))
    last = Math.max(last, Math.ceil(b.end / 60))
  }
  first = Math.max(0, first)
  return { first, last: Math.min(24, Math.max(last, first + 1)) }
}

// ---------- Focus blocks ----------

// Stretches of focused work: productive time whose breaks (distraction, other browsing, or nothing
// tracked) are each under `gap` (5 min), at least `min` long (15 min) and at least `share` (75%)
// productive. Returns [{ start, end, focus }].
export function focusBlocks(segs, { min = 900, gap = 300, share = 0.75 } = {}) {
  const prod = segs.filter(([, , k]) => isFocus(k)).sort((a, b) => a[0] - b[0])
  const blocks = []
  let cur = null
  const close = () => {
    if (cur && cur.end - cur.start >= min && cur.focus / (cur.end - cur.start) >= share) blocks.push(cur)
  }
  for (const [a, b] of prod) {
    if (cur && a - cur.end <= gap) {
      cur.focus += Math.max(0, b - Math.max(a, cur.end))
      cur.end = Math.max(cur.end, b)
    } else {
      close()
      cur = { start: a, end: b, focus: b - a }
    }
  }
  close()
  return blocks
}

// How focus blocks spread over lengths. No length is the right one; this only shows yours.
export const SPREAD = [
  { label: '15–30m', from: 900, to: 1800 },
  { label: '30–60m', from: 1800, to: 3600 },
  { label: '1–1.5h', from: 3600, to: 5400 },
  { label: '1.5h+', from: 5400, to: Infinity },
]

export function blockSpread(blocks) {
  return SPREAD.map(({ label, from, to }) => ({ label, count: blocks.filter((b) => b.end - b.start >= from && b.end - b.start < to).length }))
}

// ---------- A range ----------

const emptyGate = () => ({ visits: 0, back: 0, passes: 0, fights: 0, wins: 0, losses: 0, emergencies: 0 })

// What the tiles and lists say about a range. `days` are { key, record } for its days up to today
// (record null where there's no data); `budgetSec` is the daily distraction budget. Over more than a
// day the budget counts the days you tracked, so the months before you started don't swell it.
export function summarize(days, tasks, budgetSec) {
  const s = {
    focus: 0,
    byYou: 0,
    distracted: 0,
    other: 0,
    gate: emptyGate(),
    sites: {},
    perTask: {},
    blocks: [],
    plan: { count: 0, done: 0, top: 0, topDone: 0, planned: 0 },
    onTrack: 0,
    dataDays: 0,
    days: days.length,
    budget: 0,
  }
  for (const { key, record } of days) {
    const plan = dayPlan(tasks, key)
    for (const f of Object.keys(s.plan)) s.plan[f] += plan[f]
    if (!record) continue
    const k = kindsWithin(record.segs)
    s.focus += k.f + k.m
    s.byYou += k.m
    s.distracted += k.d
    s.other += k.n
    for (const f of Object.keys(s.gate)) s.gate[f] += record.gate?.[f] ?? 0
    for (const [host, sec] of Object.entries(record.sites)) s.sites[host] = (s.sites[host] ?? 0) + sec
    for (const [id, sec] of Object.entries(record.tasks)) s.perTask[id] = (s.perTask[id] ?? 0) + sec
    s.blocks.push(...focusBlocks(record.segs))
    const ok = onTrack(record, plan, budgetSec)
    if (ok !== null) s.dataDays++
    if (ok) s.onTrack++
  }
  s.budget = budgetSec * (days.length === 1 ? 1 : Math.max(s.dataDays, 1))
  return s
}

// Each task's productive time over a range against the time planned for it, a repeated task's sessions
// together as one row, most time first: { id, task, sessions, planned, actual, done }. `keys` are the
// range's days up to today; `perTask` its productive seconds by task id. A row is done when every
// session planned in the range is.
export function taskRows(tasks, keys, perTask) {
  const inRange = new Set(keys)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const rows = new Map()
  const row = (id) => {
    const task = byId.get(id)
    const k = task?.series ?? id
    if (!rows.has(k)) rows.set(k, { id: k, task, sessions: 0, planned: 0, actual: 0, done: true })
    return rows.get(k)
  }
  for (const t of tasks) {
    if (!inRange.has(countsOn(t))) continue
    const r = row(t.id)
    r.sessions++
    r.planned += plannedSeconds(t)
    if (!t.done) r.done = false
  }
  for (const [id, sec] of Object.entries(perTask)) row(id).actual += sec
  return [...rows.values()]
    .map((r) => ({ ...r, done: r.sessions ? r.done : Boolean(r.task?.done) }))
    .sort((a, b) => b.actual - a.actual || b.planned - a.planned)
}

// ---------- Against what ----------

// The four days before `key` on its weekday, which make your usual for it.
export const usualKeys = (key) => [1, 2, 3, 4].map((w) => addDays(key, -7 * w))

// Your usual productive time for `key`'s weekday: the mean of those four days, up to `upTo` seconds
// into each (the same clock time, for a day still going), leaving out days with nothing tracked.
// Null with fewer than two such days. `records` is a Map of key -> record.
export function usualFocus(records, key, upTo = 86400) {
  const vals = []
  for (const k of usualKeys(key)) {
    const r = records.get(k)
    if (!trackedSeconds(r)) continue
    const t = kindsWithin(r.segs, 0, upTo)
    vals.push(t.f + t.m)
  }
  if (vals.length < 2) return null
  return { seconds: vals.reduce((s, v) => s + v, 0) / vals.length, days: vals.length }
}

// '40m more' or '25m less'; null when under `close` (10 min) apart, which reads as about the same.
export function difference(a, b, close = 600) {
  const d = a - b
  if (Math.abs(d) < close) return null
  return `${duration(Math.abs(d))} ${d > 0 ? 'more' : 'less'}`
}

const weekdayName = (key) => parseKey(key).toLocaleDateString('en-GB', { weekday: 'long' })
const dayName = (key) => parseKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

// One line above a day's numbers, in actual values: against your usual for the weekday when there is
// one, else against the day's plan. Null when there's nothing worth saying.
export function dayInsight({ key, focus, usual, live, planned }) {
  const by = live ? ' by now' : ''
  if (usual) {
    const diff = difference(focus, usual.seconds)
    const name = weekdayName(key)
    return diff ? `${diff} productive time than a usual ${name}${by}` : `About as productive as a usual ${name}${by}`
  }
  if (planned > 0 && focus >= planned) return `Planned time reached, ${duration(focus)} productive`
  if (planned > 0 && live) return `${duration(planned - focus)} of planned time to go`
  return null
}

// The day with the most productive time among `days` ({ key, focus }), when at least two have any.
export function bestDay(days) {
  const some = days.filter((d) => d.focus > 0)
  if (some.length < 2) return null
  return some.reduce((a, b) => (b.focus > a.focus ? b : a))
}

// One line above a week, month or year. `days` are { key, focus } for its days up to today.
export function rangeInsight(range, days) {
  if (range === 'week') {
    const best = bestDay(days)
    return best ? `Best day ${weekdayName(best.key)}, ${duration(best.focus)} productive` : null
  }
  if (range === 'month') {
    const best = bestDay(days)
    if (!best) return null
    const n = days.filter((d) => d.focus > 0).length
    return `Productive on ${n} of ${days.length} days, most on ${dayName(best.key)}`
  }
  const months = new Map()
  for (const d of days) months.set(d.key.slice(0, 7), (months.get(d.key.slice(0, 7)) ?? 0) + d.focus)
  const some = [...months].filter(([, f]) => f > 0)
  if (some.length < 2) return null
  const [month, focus] = some.reduce((a, b) => (b[1] > a[1] ? b : a))
  return `Best month ${parseKey(`${month}-01`).toLocaleDateString('en-GB', { month: 'long' })}, ${duration(focus)} productive`
}

const BEFORE_DAYS = 3 // tracked days before holding them against your guess

// Distracted time a day over the tracked `days` ({ record }), against what you guessed in setup
// (settings.baselineMin). Null without a guess, or before there are enough days to say.
export function beforeLine(days, baselineMin) {
  const tracked = days.filter((d) => trackedSeconds(d.record) > 0)
  if (!baselineMin || tracked.length < BEFORE_DAYS) return null
  const sum = tracked.reduce((n, d) => n + kindsWithin(d.record.segs).d, 0)
  return `Distracted ${duration(sum / tracked.length)} a day, against the ${duration(baselineMin * 60)} you guessed before LivingOS`
}

// ---------- Calendar ----------

// Productive time on a calendar, in one hue: 0 for a tracked day with none, then 1–5 for under 30m,
// 1h, 2h, 4h, and 4h or more.
export const HEAT_STEPS = [1800, 3600, 7200, 14400]

export function heatLevel(seconds) {
  if (!seconds) return 0
  return HEAT_STEPS.filter((s) => seconds >= s).length + 1
}

// ---------- Patterns, once there's enough to go on ----------

export const WINDOW_DAYS = 10 // tracked days before naming a focus window
export const WEEKDAY_DAYS = 28 // tracked days before comparing weekdays

// Productive share of tracked time in two-hour windows across your day, over the tracked days in
// `records` (an array). The best window is the highest share among those with on average 10 minutes
// or more tracked a day.
export function focusWindows(records, { dayStart, dayEnd }) {
  const from = Math.floor(hmToMin(dayStart) / 120) * 2
  const to = Math.min(Math.ceil(hmToMin(dayEnd) / 120) * 2, 24)
  const windows = []
  for (let h = from; h < to; h += 2) windows.push({ from: h, to: h + 2, focus: 0, tracked: 0, share: 0 })
  let days = 0
  for (const r of records) {
    if (!trackedSeconds(r)) continue
    days++
    for (const w of windows) {
      const k = kindsWithin(r.segs, w.from * 3600, w.to * 3600)
      w.focus += k.f + k.m
      w.tracked += k.f + k.m + k.d + k.n
    }
  }
  for (const w of windows) w.share = w.tracked ? w.focus / w.tracked : 0
  const best = windows.filter((w) => w.tracked >= days * 600 && w.focus > 0).reduce((a, b) => (!a || b.share > a.share ? b : a), null)
  return { days, windows, best }
}

// Mean productive time per weekday, Monday first, over the tracked days among `days` ({ key, record }).
export function weekdayAverages(days) {
  const out = Array.from({ length: 7 }, (_, i) => ({ weekday: i, total: 0, n: 0, avg: 0 }))
  for (const { key, record } of days) {
    if (!trackedSeconds(record)) continue
    const w = out[(parseKey(key).getDay() + 6) % 7]
    const k = kindsWithin(record.segs)
    w.total += k.f + k.m
    w.n++
  }
  for (const w of out) w.avg = w.n ? w.total / w.n : 0
  return out
}
