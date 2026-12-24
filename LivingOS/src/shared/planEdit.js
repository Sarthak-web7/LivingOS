// Changing blocks on the Plan page, one or several at once, and taking changes back. Everything here turns
// a task list into the next one; newtab/usePlanEdits.js saves it. `at` is the moment and your day:
// { today, nowMin, dayStart }. Results are { tasks, changed, made, refusal }: the new list, the ids changed or
// removed, the ids of the copies made, and why a running locked block kept out of it (lock.js), or null.
import { addDays, daysUntil, hmToMin } from './dates.js'
import { lockHolds, lockRefusal } from './lock.js'
import { blockOf, DAY_MIN, DEFAULT_BLOCK, firstFree, minLabel, SNAP, suggestStart } from './plan.js'
import { sessionDays, withRepeats } from './tasks.js'

const lengthOf = (task) => task.estimate || DEFAULT_BLOCK
const byId = (tasks, id) => tasks.find((t) => t.id === id)
const pickTasks = (tasks, ids) => ids.map((id) => byId(tasks, id)).filter(Boolean)
const byTime = (a, b) => (a.day ?? '').localeCompare(b.day ?? '') || hmToMin(a.start ?? '24:00') - hmToMin(b.start ?? '24:00')

// ---------- Several at once ----------

// `patches`: { taskId: fields }.
export function patchEach(tasks, patches, at) {
  let refusal = null
  const changed = []
  const next = tasks.map((t) => {
    const patch = patches[t.id]
    if (!patch) return t
    const no = lockRefusal(t, patch, at.today, at.nowMin)
    if (no) {
      refusal ??= no
      return t
    }
    changed.push(t.id)
    return { ...t, ...patch }
  })
  return { tasks: next, changed, made: [], refusal }
}

export function removeEach(tasks, ids, at) {
  let refusal = null
  const changed = []
  const next = tasks.filter((t) => {
    if (!ids.includes(t.id)) return true
    const no = lockRefusal(t, { locked: false }, at.today, at.nowMin)
    if (no) refusal ??= no
    else changed.push(t.id)
    return Boolean(no)
  })
  return { tasks: next, changed, made: [], refusal }
}

// How far blocks ({ start, end }) can shift together, when `delta` minutes is asked: none past midnight or
// before `floor`.
export function clampShift(blocks, delta, floor = 0) {
  const first = Math.min(...blocks.map((b) => b.start))
  const last = Math.max(...blocks.map((b) => b.end))
  return Math.min(Math.max(delta, floor - first), DAY_MIN - last)
}

// ---------- Move to ----------

const freeStart = (tasks, task, at) => minLabel(suggestStart(tasks.filter((t) => t.id !== task.id), at.today, task.estimate, at))

// When a task starts on `day`: at its own time, or the next free one when that's today and its time has gone.
function startOn(tasks, task, day, at) {
  if (!task.start || task.done || day !== at.today || hmToMin(task.start) >= at.nowMin) return task.start
  return freeStart(tasks, task, at)
}

// One after another, so each finds its place among those already moved.
function moveEach(tasks, ids, at, patchOf) {
  const out = { tasks, changed: [], made: [], refusal: null }
  for (const { id } of pickTasks(tasks, ids).sort(byTime)) {
    const r = patchEach(out.tasks, { [id]: patchOf(byId(out.tasks, id), out.tasks) }, at)
    out.tasks = r.tasks
    out.changed.push(...r.changed)
    out.refusal ??= r.refusal
  }
  return out
}

export const moveToDay = (tasks, ids, day, at) => moveEach(tasks, ids, at, (t, list) => ({ day, start: startOn(list, t, day, at) }))

export const moveByDays = (tasks, ids, days, at) =>
  moveEach(tasks, ids, at, (t, list) => {
    const day = addDays(t.day ?? at.today, days)
    return { day, start: startOn(list, t, day, at) }
  })

export const moveToFree = (tasks, ids, at) => moveEach(tasks, ids, at, (t, list) => ({ day: at.today, start: freeStart(list, t, at) }))

export const makeUntimed = (tasks, ids, at) => moveEach(tasks, ids, at, (t) => ({ day: t.day > at.today ? t.day : at.today, start: null }))

// ---------- Copies ----------

// A copy that lands on now comes without its lock: it would hold at once, and undo couldn't lift it.
const calm = (copy, at) => (lockHolds(copy, at.today, at.nowMin) ? { ...copy, locked: false } : copy)

// Copies each task to each of `days` as Repeat does: one more session on each day that has none.
export function copyToDays(tasks, ids, days, at) {
  let next = tasks
  const made = []
  for (const { id } of pickTasks(tasks, ids).sort(byTime)) {
    const had = new Set(next.map((t) => t.id))
    next = withRepeats(next, id, days)
    for (const copy of next.filter((t) => !had.has(t.id))) {
      made.push(copy.id)
      const placed = calm({ ...copy, start: startOn(next, copy, copy.day, at) }, at)
      next = next.map((t) => (t.id === copy.id ? placed : t))
    }
  }
  return { tasks: next, changed: [], made, refusal: null }
}

export function copyByDays(tasks, ids, days, at) {
  const out = { tasks, changed: [], made: [], refusal: null }
  for (const t of pickTasks(tasks, ids)) {
    const r = copyToDays(out.tasks, [t.id], [addDays(t.day ?? at.today, days)], at)
    out.tasks = r.tasks
    out.made.push(...r.made)
  }
  return out
}

// Adds a copy of `source` (a task, maybe as it was when copied) at `day` and `start`. On a day without that
// task it joins its repeat, so they share one deadline and tally; a second one that day, or a copy of a task
// that has gone or was changed into another since, is a task of its own.
function addCopy(tasks, source, { day, start }, at) {
  const live = byId(tasks, source.id)
  const same = live && live.title === source.title && live.due === source.due
  const joins = same && live.day !== day && !sessionDays(tasks, live.id).has(day)
  const series = joins ? (live.series ?? crypto.randomUUID()) : null
  const copy = calm({ ...source, id: crypto.randomUUID(), day, start, series, done: false, doneAt: null, gcal: null, later: null }, at)
  return { tasks: [...tasks.map((t) => (joins && t.id === live.id && !t.series ? { ...t, series } : t)), copy], id: copy.id }
}

function addCopies(tasks, places, at) {
  let next = tasks
  const made = []
  for (const { item, ...place } of places) {
    const r = addCopy(next, item, place, at)
    next = r.tasks
    made.push(r.id)
  }
  return { tasks: next, changed: [], made, refusal: null }
}

// Where each of `items` lands when they're pasted on `day`, at `start` (minutes) or at their own times.
// The first goes there and the others keep their distance from it. Untimed ones stay untimed, unless there
// are only those and a time was picked: then they follow each other from it.
export function pastePlaces(items, { day, start = null }) {
  const sorted = [...items].sort(byTime)
  if (!sorted.length) return []
  const timed = sorted.filter((t) => t.start)
  const firstDay = sorted[0].day ?? day
  const dayOf = (t) => addDays(day, daysUntil(t.day ?? firstDay, firstDay))
  if (start === null) return sorted.map((item) => ({ item, day: dayOf(item), start: item.start }))
  if (!timed.length) {
    let from = start
    return sorted.map((item) => {
      const s = Math.min(from, DAY_MIN - SNAP)
      from = s + lengthOf(item)
      return { item, day, start: minLabel(s) }
    })
  }
  const by = clampShift(timed.map(blockOf), start - hmToMin(timed[0].start))
  return sorted.map((item) => ({ item, day: dayOf(item), start: item.start ? minLabel(hmToMin(item.start) + by) : null }))
}

export const pasteCopies = (tasks, items, target, at) => addCopies(tasks, pastePlaces(items, target), at)

// What was cut: the tasks themselves move, with their links and tallies.
export function pasteMoves(tasks, items, target, at) {
  const here = pickTasks(tasks, items.map((t) => t.id))
  return patchEach(tasks, Object.fromEntries(pastePlaces(here, target).map(({ item, day, start }) => [item.id, { day, start }])), at)
}

// A block dragged with Ctrl held leaves itself behind. `moves`: { taskId: { day, start } }.
export const copyMoves = (tasks, moves, at) => addCopies(tasks, pickTasks(tasks, Object.keys(moves)).map((item) => ({ item, ...moves[item.id] })), at)

// A copy of each in the next free time after it, that day.
export function duplicate(tasks, ids, at) {
  const out = { tasks, changed: [], made: [], refusal: null }
  for (const t of pickTasks(tasks, ids).sort(byTime)) {
    const day = t.day ?? at.today
    const b = blockOf(t)
    const start = b ? minLabel(firstFree(out.tasks, day, day === at.today ? Math.max(b.end, at.nowMin) : b.end, lengthOf(t))) : null
    const r = addCopy(out.tasks, t, { day, start }, at)
    out.tasks = r.tasks
    out.made.push(r.id)
  }
  return out
}

// ---------- The whole day ----------

const openBlocks = (tasks, day) => tasks.filter((t) => t.day === day && t.start && !t.done)

// The blocks Shift moves: the day's open ones; today those that haven't started.
export const shiftable = (tasks, day, at) => openBlocks(tasks, day).filter((t) => day !== at.today || hmToMin(t.start) > at.nowMin)

export function shiftDay(tasks, day, minutes, at) {
  const list = shiftable(tasks, day, at)
  if (!list.length) return { tasks, changed: [], made: [], refusal: null }
  const floor = day === at.today ? Math.ceil(at.nowMin / SNAP) * SNAP : 0
  const by = clampShift(list.map(blockOf), minutes, floor)
  if (!by || Math.sign(by) !== Math.sign(minutes)) return { tasks, changed: [], made: [], refusal: null }
  return patchEach(tasks, Object.fromEntries(list.map((t) => [t.id, { start: minLabel(hmToMin(t.start) + by) }])), at)
}

export const clearable = openBlocks
export const clearDay = (tasks, day, at) => removeEach(tasks, clearable(tasks, day).map((t) => t.id), at)

// ---------- All copies ----------

const nameOf = (task) => task.title.trim().toLowerCase()

// The other open tasks from today on that are the same work: in the same repeat, or with the same title.
export function copiesOf(tasks, id, today) {
  const task = byId(tasks, id)
  if (!task) return []
  const same = (t) => (task.series && t.series === task.series) || nameOf(t) === nameOf(task)
  return tasks.filter((t) => t.id !== id && !t.done && t.day && t.day >= today && same(t))
}

export const APPLY = {
  time: ['start', 'estimate'],
  look: ['color', 'priority'],
  all: ['title', 'start', 'estimate', 'color', 'priority', 'tag', 'notes', 'due', 'tallyFrom', 'sites', 'helpers', 'locked'],
}

export const fieldsOf = (task, what) => Object.fromEntries(APPLY[what].map((k) => [k, task[k] ?? null]))

// Gives the copies `fields` of task `id`. One that had left its repeat when its title or deadline changed
// comes back into it (`at.series`), now that they all have the new one.
export function applyToCopies(tasks, id, copies, fields, at) {
  const { locked, ...rest } = fields
  const startsLock = (t) => locked && !t.locked && lockHolds({ ...t, ...fields }, at.today, at.nowMin)
  const r = patchEach(tasks, Object.fromEntries(pickTasks(tasks, copies).map((t) => [t.id, startsLock(t) ? rest : fields])), at)
  if (at.series && r.changed.length) r.tasks = r.tasks.map((t) => (t.id === id && !t.series ? { ...t, series: at.series } : t))
  return r
}

// ---------- Undo ----------

// Kept out of steps: Google's link belongs to the sync, which must see an undone change as a new edit.
const NOT_OURS = new Set(['gcal'])
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// What changed between two lists, as { label, changes: [{ id, before, after }] }, or null for nothing. A task
// that was changed has only the fields that did; one added has no `before`, one removed no `after`.
export function diffStep(before, after, label) {
  const next = new Map(after.map((t) => [t.id, t]))
  const had = new Set(before.map((t) => t.id))
  const changes = []
  for (const old of before) {
    const now = next.get(old.id)
    if (!now) {
      changes.push({ id: old.id, before: old, after: null })
      continue
    }
    const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])].filter((k) => !NOT_OURS.has(k) && !equal(old[k], now[k]))
    if (keys.length) changes.push({ id: old.id, before: pickKeys(old, keys), after: pickKeys(now, keys) })
  }
  for (const t of after) if (!had.has(t.id)) changes.push({ id: t.id, before: null, after: t })
  return changes.length ? { label, changes } : null
}

const pickKeys = (task, keys) => Object.fromEntries(keys.map((k) => [k, task[k]]))

// Sets the fields; one that wasn't there before goes.
function withFields(task, fields) {
  const next = { ...task, ...fields }
  for (const k of Object.keys(fields)) if (fields[k] === undefined) delete next[k]
  return next
}

// Takes a step back ('undo') or makes it again ('redo'), field by field, so what changed elsewhere since
// stays. When a running locked block refuses any of it, nothing changes.
export function applyStep(tasks, step, way, at) {
  const [to, from] = way === 'undo' ? ['before', 'after'] : ['after', 'before']
  let next = tasks
  const changed = []
  const removed = []
  for (const c of step.changes) {
    const task = byId(next, c.id)
    if (!c[from]) {
      if (task) continue
      next = [...next, { ...c[to], gcal: null }] // its event went from Google with it: it gets a new one
    } else {
      if (!task) continue
      const refusal = lockRefusal(task, c[to] ?? { locked: false }, at.today, at.nowMin)
      if (refusal) return { tasks, changed: [], removed: [], refusal }
      if (!c[to]) removed.push(c.id)
      next = c[to] ? next.map((t) => (t.id === c.id ? withFields(t, c[to]) : t)) : next.filter((t) => t.id !== c.id)
    }
    changed.push(c.id)
  }
  return { tasks: next, changed, removed, refusal: null }
}

// ---------- The work as a whole ----------

// The open sessions of task `id`'s repeat, itself with them; a one-off is its only one.
export function sessionsOf(tasks, id) {
  const task = byId(tasks, id)
  return task ? tasks.filter((t) => !t.done && (t.id === id || (task.series && t.series === task.series))) : []
}

const patchAll = (tasks, list, patchOf, at) => patchEach(tasks, Object.fromEntries(list.map((t) => [t.id, patchOf(t)])), at)

// Gives every open session of task `id` the same fields: they share one deadline, one row on the new tab.
export const patchWork = (tasks, id, fields, at) => patchAll(tasks, sessionsOf(tasks, id), () => fields, at)

// Its deadline, or none. The tally counts from today when it had none.
export const setDue = (tasks, id, due, at) => patchAll(tasks, sessionsOf(tasks, id), (t) => ({ due, ...(due && !t.due ? { tallyFrom: at.today } : {}) }), at)

const ONES_OWN = new Set(['day', 'done', 'doneAt', 'series', 'later', 'tally', 'order'])

// When a step changed one task: what its other copies could take from it too, or null. `series` is the repeat
// it left by that change, if it did.
export function shareable(step) {
  const [c] = step?.changes ?? []
  if (step?.changes.length !== 1 || !c.before || !c.after) return null
  const fields = Object.fromEntries(Object.entries(c.after).filter(([k]) => !ONES_OWN.has(k)))
  return Object.keys(fields).length ? { id: c.id, fields, series: c.before.series ?? null } : null
}
