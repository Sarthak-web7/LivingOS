// Two-way Google Calendar sync, the part that needs no network: how tasks and Google events map
// onto each other, and how a list of events merges into the task list. The background worker
// (src/background/calendar.js) does the talking to Google.
//
// The rules (agreed 2026-12-21):
// - Events on your main calendar that you made yourself (on your phone or anywhere) become tasks.
// - Everything else (invites, holidays, other calendars) shows as busy time, not as tasks.
// - Open tasks with a time go onto your main calendar; a task already linked stays linked.
// - Priority, deadline and tag ride along hidden on the event. Done and tally marks stay here.
// - When both sides changed since the last sync, the newer edit wins.
// - A locked block that is running now ignores changes from Google until it ends (lock.js).
//
// A linked task carries gcal: { id, etag, sig }: the event's id, its version when last synced,
// and sigOf() the task at that moment. A task whose sigOf() differs from gcal.sig has edits to send.
import { addDays, dayKey, minToHm } from './dates.js'
import { lockHolds } from './lock.js'
import { DAY_MIN, DEFAULT_BLOCK } from './plan.js'
import { NORMAL, newTask } from './tasks.js'

// How far ahead the main calendar is read. Events further out arrive as the days come closer.
export const WINDOW_DAYS = 28

// LivingOS colours and Google's 11 event colours (1 Lavender, 2 Sage, 3 Grape, 4 Flamingo, 5 Banana,
// 6 Tangerine, 7 Peacock, 8 Graphite, 9 Blueberry, 10 Basil, 11 Tomato).
const TO_GOOGLE = { red: '11', orange: '6', yellow: '5', green: '2', teal: '7', blue: '9', purple: '3', pink: '4' }
const FROM_GOOGLE = { 1: 'purple', 2: 'green', 3: 'purple', 4: 'pink', 5: 'yellow', 6: 'orange', 7: 'teal', 9: 'blue', 10: 'green', 11: 'red' }

export const googleColor = (key) => TO_GOOGLE[key] ?? null
export const colorFromGoogle = (id) => FROM_GOOGLE[id] ?? null

const pad = (n) => String(n).padStart(2, '0')
// Local midnight of `day` plus `min` minutes (past midnight runs into the next day).
const at = (day, min) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 0, min)
}
// '2026-12-21T15:00:00': wall-clock time, read in the time zone sent beside it.
const wallClock = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`

// The fields a task shares with its event, as one string: when it changes, there is something to send.
export function sigOf(task) {
  return JSON.stringify([
    task.title,
    task.day ?? null,
    task.start ?? null,
    task.start ? task.estimate || DEFAULT_BLOCK : null,
    task.notes || '',
    googleColor(task.color),
    task.priority ?? NORMAL,
    task.due ?? '',
    task.tag ?? '',
  ])
}

// The event for a task, as Calendar API JSON. Nulls clear a field when patching; leave them out
// (withoutNulls) when creating. An untimed task becomes an all-day event.
export function taskToEvent(task, timeZone) {
  const timed = Boolean(task.start)
  const [h, m] = timed ? task.start.split(':').map(Number) : [0, 0]
  const from = h * 60 + m
  const len = task.estimate || DEFAULT_BLOCK
  return {
    summary: task.title,
    description: task.notes ?? '',
    start: timed ? { dateTime: wallClock(at(task.day, from)), timeZone, date: null } : { date: task.day, dateTime: null, timeZone: null },
    end: timed ? { dateTime: wallClock(at(task.day, from + len)), timeZone, date: null } : { date: addDays(task.day, 1), dateTime: null, timeZone: null },
    colorId: googleColor(task.color),
    extendedProperties: {
      private: { livingos: task.id, priority: String(task.priority ?? NORMAL), due: task.due ?? '', tag: task.tag ?? '' },
    },
  }
}

export function withoutNulls(value) {
  if (Array.isArray(value)) return value.map(withoutNulls)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null).map(([k, v]) => [k, withoutNulls(v)]))
}

// The task fields an event sets. Priority, deadline and tag only when the event carries them.
export function eventToFields(event) {
  const own = event.extendedProperties?.private ?? {}
  const fields = {
    title: event.summary?.trim() || '(No title)',
    notes: event.description || null,
    color: colorFromGoogle(event.colorId),
  }
  if (event.start?.date) {
    fields.day = event.start.date
    fields.start = null
  } else {
    const s = new Date(event.start.dateTime)
    const e = new Date(event.end?.dateTime ?? event.start.dateTime)
    fields.day = dayKey(s)
    fields.start = minToHm(s.getHours() * 60 + s.getMinutes())
    fields.estimate = Math.min(Math.max(Math.round((e - s) / 60000), 1), DAY_MIN)
  }
  const priority = Number(own.priority)
  if ([1, 2, 3].includes(priority)) fields.priority = priority
  if ('due' in own) fields.due = /^\d{4}-\d{2}-\d{2}$/.test(own.due) ? own.due : null
  if ('tag' in own) fields.tag = own.tag || null
  return fields
}

// Made by you on your main calendar (or by LivingOS), an ordinary event, and at a time: it becomes a
// task. All-day events stay calendar entries (the schedule's All day row), unless LivingOS has marked one
// as a task's: that's an untimed task. Birthdays, out-of-office, focus time and events Gmail made from
// emails stay entries too.
export function isTaskEvent(event) {
  if (event.status === 'cancelled') return false
  if (event.eventType && event.eventType !== 'default') return false
  const ours = Boolean(event.extendedProperties?.private?.livingos)
  return ours || Boolean(event.start?.dateTime && event.creator?.self)
}

const linkOf = (event, task) => ({ id: event.id, etag: event.etag, sig: sigOf(task) })
const editedAfter = (dirty, taskId, event) => Boolean(dirty[taskId]) && dirty[taskId] > Date.parse(event.updated || 0)
const lockedAt = (task, now) => {
  const d = new Date(now)
  return lockHolds(task, dayKey(d), d.getHours() * 60 + d.getMinutes())
}

// Merges the main calendar's events from `from` (today) up to `to` into the task list.
// `dirty` holds when each task was last edited here; `deleting` the event ids about to be deleted.
// Returns the new list, whether it changed, and the linked tasks in the window whose event wasn't
// in the list (deleted, or moved out of the window): look each one up with applyLookup().
export function planPull({ tasks, events, dirty = {}, deleting = [], from, to, now = Date.now(), makeId = () => crypto.randomUUID() }) {
  const skip = new Set(deleting)
  const next = tasks.map((t) => ({ ...t }))
  const byEvent = new Map(next.filter((t) => t.gcal?.id).map((t) => [t.gcal.id, t]))
  const byId = new Map(next.map((t) => [t.id, t]))
  const seen = new Set()
  const added = []
  let changed = false

  for (const event of events) {
    if (!isTaskEvent(event) || skip.has(event.id)) continue
    seen.add(event.id)
    let task = byEvent.get(event.id)
    if (!task) {
      // An event LivingOS made, for a task that lost its link: link it again rather than copy it.
      const own = byId.get(event.extendedProperties?.private?.livingos)
      if (own && !own.gcal?.id) task = own
    }
    if (task) {
      if (task.gcal?.id === event.id && task.gcal.etag === event.etag) continue
      if (editedAfter(dirty, task.id, event)) continue // your newer edit goes up in the push
      if (lockedAt(task, now)) continue // a running locked block waits; the next pull after it ends applies this
      Object.assign(task, eventToFields(event))
      task.gcal = linkOf(event, task)
      changed = true
    } else {
      const fresh = newTask({ id: makeId(), createdAt: now, order: now + added.length, ...eventToFields(event) })
      fresh.gcal = linkOf(event, fresh)
      added.push(fresh)
      changed = true
    }
  }

  const missing = next
    .filter((t) => t.gcal?.id && !seen.has(t.gcal.id) && !skip.has(t.gcal.id) && t.day && t.day >= from && t.day < to)
    .map((t) => t.id)
  return { tasks: added.length ? [...next, ...added] : next, changed, missing }
}

// A linked task whose event wasn't where it was expected, with what Google says about that event
// now (null if Google no longer has it). Deleted there, or no longer a task's event:
// the task goes too, unless it's done or has edits not yet sent (then it stays, unlinked). Moved:
// the task follows.
export function applyLookup(tasks, taskId, event, dirty = {}, now = Date.now()) {
  return tasks.flatMap((t) => {
    if (t.id !== taskId) return [t]
    if (lockedAt(t, now)) return [t]
    if (!event || !isTaskEvent(event)) return t.done || dirty[t.id] ? [{ ...t, gcal: null }] : []
    if (editedAfter(dirty, t.id, event)) return [t]
    const next = { ...t, ...eventToFields(event) }
    return [{ ...next, gcal: linkOf(event, next) }]
  })
}

// Does this task have something to send to Google? Linked: when it changed since the last sync.
// Not linked: when it's open, has a time, and is for today or later.
export function needsPush(task, today) {
  if (task.gcal?.id) return sigOf(task) !== task.gcal.sig
  return Boolean(!task.done && task.day && task.start && task.day >= today)
}

// What a change to the task list means for Google: events to delete (linked tasks that were
// removed) and tasks edited just now (their shared fields changed and differ from the last sync).
export function diffTasks(before = [], after = []) {
  const next = new Map(after.map((t) => [t.id, t]))
  const prev = new Map(before.map((t) => [t.id, t]))
  const deletes = before.filter((t) => t.gcal?.id && !next.has(t.id)).map((t) => t.gcal.id)
  const edited = after
    .filter((t) => {
      const sig = sigOf(t)
      const old = prev.get(t.id)
      return sig !== t.gcal?.sig && (!old || sigOf(old) !== sig)
    })
    .map((t) => t.id)
  return { deletes, edited }
}

// Events shown as busy time, one piece per day: { key, id, title, day, start, end, allDay, link }.
// Events you declined are left out; an event past midnight is cut there and goes on next day.
export function busyItems(events, { from, to }) {
  const out = []
  for (const event of events) {
    if (event.status === 'cancelled') continue
    if (event.attendees?.some((a) => a.self && a.responseStatus === 'declined')) continue
    const base = { id: event.id, title: event.summary?.trim() || 'Busy', link: event.htmlLink ?? null }
    if (event.start?.date) {
      const last = event.end?.date ?? addDays(event.start.date, 1)
      for (let d = event.start.date; d < last && d < to; d = addDays(d, 1)) {
        if (d >= from) out.push({ ...base, key: `${event.id}:${d}`, day: d, allDay: true, start: 0, end: DAY_MIN })
      }
      continue
    }
    if (!event.start?.dateTime) continue
    const s = new Date(event.start.dateTime)
    const e = new Date(event.end?.dateTime ?? event.start.dateTime)
    for (let d = dayKey(s); d < to && at(d, 0) < e; d = addDays(d, 1)) {
      const midnight = at(d, 0)
      const a = Math.max(0, Math.round((s - midnight) / 60000))
      const b = Math.min(DAY_MIN, Math.round((e - midnight) / 60000))
      if (d >= from && b > a) out.push({ ...base, key: `${event.id}:${d}`, day: d, allDay: false, start: a, end: b })
    }
  }
  return out
}
