// Notifications: one inbox list that the island and the dashboard both read.
// Three levels: an ask waits for an answer, a note (heads-up) shows for a few seconds, a list item only waits in the list.
// Pure: the background runs these each tick and keeps the result in storage.
import { addDays, hmToMin, midnightOf, parseKey } from './dates.js'
import { duration } from './format.js'
import { blockOf, saidLater } from './plan.js'
import { HOP_MS, MAX_STEP_MS, classify } from './productive.js'
import { tallyOpensAt, toCross } from './ritual.js'
import { deadlineTasks, nowAndNext, toPlace, todayTasks } from './tasks.js'

export const KINDS = {
  soon: { level: 'note', urgent: true, system: true },
  late: { level: 'note' },
  plan: { level: 'note', system: true },
  tally: { level: 'note', system: true },
  drift: { level: 'ask' },
  review: { level: 'ask', system: true },
  start: { level: 'ask' }, // "2 minutes in. Keep going?" after Start 2 minutes at the gate
  limit: { level: 'note', urgent: true }, // most of the day's limit is used: said while there's time to stop
  budget: { level: 'list' }, // the limit is reached
  deadline: { level: 'list' },
}

export const NOTE_MS = 8000 // a heads-up shows this long, then folds
export const CAP_MS = 600_000 // one new interruption per 10 minutes (soon and limit are exempt)
export const SOON_MIN = 5 // the heads-up before a block
export const LATE_MIN = 10 // the heads-up into a block that started without you
export const BREAK_MS = 1_800_000 // "Taking a break" keeps the drift check quiet this long
export const RESET_MS = 1_200_000 // this long with nothing in Chrome is a break: the drift stretch starts over
export const LAST_SEC = 300 // the last word before the limit comes with this much left
const LIMIT_NOTE_MS = 120_000 // its minutes go stale: one that couldn't show by then leaves
export const KEEP_DAYS = 7 // the list keeps a week

const levelOf = (item) => KINDS[item.kind]?.level

export function emptyInbox() {
  return { items: [], lastInterrupt: 0 }
}

// Appends the items whose id isn't there yet, unseen. The same object back when nothing is new.
export function addItems(inbox, items) {
  const have = new Set(inbox.items.map((i) => i.id))
  const fresh = []
  for (const item of items) {
    if (have.has(item.id)) continue
    have.add(item.id)
    fresh.push({ ...item, seen: false })
  }
  return fresh.length ? { ...inbox, items: [...inbox.items, ...fresh] } : inbox
}

export function prune(inbox, today) {
  const from = addDays(today, -KEEP_DAYS)
  const items = inbox.items.filter((i) => i.day >= from)
  return items.length === inbox.items.length ? inbox : { ...inbox, items }
}

export function markSeen(inbox, ids) {
  const pick = ids ? new Set(ids) : null
  return { ...inbox, items: inbox.items.map((i) => (!pick || pick.has(i.id) ? { ...i, seen: true } : i)) }
}

export function closeItem(inbox, id, answer, now) {
  return {
    ...inbox,
    items: inbox.items.map((i) => (i.id === id ? { ...i, open: false, answer, answeredAt: now, seen: true } : i)),
  }
}

// The bell's number: today's open asks, plus anything not seen yet (each counted once), plus Done with X?.
export function badgeCount(inbox, doneAsk, today) {
  let n = 0
  for (const i of inbox?.items ?? []) {
    const openAsk = i.open && levelOf(i) === 'ask' && i.day === today
    if (openAsk || !i.seen) n++
  }
  return n + (doneAsk?.open ? 1 : 0)
}

export function badgeText(n) {
  if (!n) return ''
  return n > 9 ? '9+' : String(n)
}

// The day's hours in minutes. A day that ends after midnight (end at or before start) runs to 24:00.
export function dayHours(settings) {
  const start = hmToMin(settings.dayStart)
  const end = hmToMin(settings.dayEnd)
  return { start, end: end <= start ? 1440 : end }
}

// The minutes in a block's heads-up, worked out for now: a heads-up often shows a while after it was made.
const soonLine = (start, nowMin) => ` in ${Math.max(1, Math.ceil(start - nowMin))} min`
const lateLine = (start, nowMin) => ` started ${Math.floor(nowMin - start)} min ago`

// Keeps the minutes current on the block heads-ups still waiting to show. Once seen, a line stays as it was.
export function refreshLines(inbox, nowMin) {
  let changed = false
  const items = inbox.items.map((i) => {
    if (i.seen || (i.kind !== 'soon' && i.kind !== 'late') || i.data?.start == null) return i
    const start = hmToMin(i.data.start)
    const after = i.kind === 'soon' ? soonLine(start, nowMin) : lateLine(start, nowMin)
    if (after === i.after) return i
    changed = true
    return { ...i, after }
  })
  return changed ? { ...inbox, items } : inbox
}

// A reminder turned off in Settings takes away what it already put up: its open ask is closed, its
// heads-ups and list items waiting to be seen are marked seen.
export function settleOff(inbox, settings, now) {
  const off = (i) =>
    (i.kind === 'drift' && !(settings.driftMin > 0)) ||
    (i.kind === 'review' && !settings.remindReview) ||
    ((i.kind === 'soon' || i.kind === 'late') && !settings.remindBlocks) ||
    ((i.kind === 'limit' || i.kind === 'budget' || i.kind === 'deadline') && !settings.remindNotices)
  let changed = false
  const items = inbox.items.map((i) => {
    if (!off(i)) return i
    if (i.open) {
      changed = true
      return { ...i, open: false, answer: 'off', answeredAt: now, seen: true }
    }
    if (i.seen) return i
    changed = true
    return { ...i, seen: true }
  })
  return changed ? { ...inbox, items } : inbox
}

// Everything that should be in the list by now. Ids are stable per day, so addItems keeps one of each.
export function dueNotices(c) {
  const { tasks, settings, due, now, today, nowMin, lastWorked = {}, activeId, timerTaskId, distractedSec = 0 } = c
  const midnight = midnightOf(now)
  const ms = (min) => midnight + min * 60000
  const items = []
  const add = (id, kind, strong, after, extra = {}) => items.push({ id, kind, day: today, at: now, before: '', strong, after, ...extra })

  if (settings.remindBlocks) {
    for (const t of todayTasks(tasks, today)) {
      const b = !t.done && !saidLater(t) && t.day === today && blockOf(t)
      if (!b) continue
      if (b.start - SOON_MIN <= nowMin && nowMin < b.start) {
        add(`soon:${t.id}:${today}`, 'soon', t.title, soonLine(b.start, nowMin), { taskId: t.id, until: ms(b.start), data: { start: t.start } })
      }
      const untouched = t.id !== activeId && t.id !== timerTaskId && (lastWorked[t.id] ?? 0) < ms(b.start)
      if (b.start + LATE_MIN <= nowMin && nowMin < b.end && untouched) {
        add(`late:${t.id}:${today}`, 'late', t.title, lateLine(b.start, nowMin), { taskId: t.id, until: ms(b.end), data: { start: t.start } })
      }
    }
  }

  if (due?.plan) {
    const n = toPlace(tasks, today).length
    add(`plan:${today}`, 'plan', 'Plan your day', n > 0 ? `. ${n} to place` : '', { until: ms(tallyOpensAt(settings)) })
  }
  if (due?.tally) {
    add(`tally:${today}`, 'tally', 'Cross out today', `. ${toCross(tasks, today).length} to mark`, { until: parseKey(addDays(today, 1)).getTime() })
  }

  if (settings.remindNotices) {
    const hours = dayHours(settings)
    // At any hour, as the limit itself holds: at 80%, and again with 5 minutes left when that comes later.
    const limit = settings.budgetMin * 60
    const left = limit - distractedSec
    const last = limit * 0.2 > LAST_SEC && left <= LAST_SEC
    if (limit > 0 && left <= 0) add(`limit100:${today}`, 'budget', 'Limit reached', '. Breaks take a fight now')
    else if (limit > 0 && left <= limit * 0.2) {
      add(`${last ? 'limitlast' : 'limit80'}:${today}`, 'limit', `${duration(left)} left`, ` of today's ${duration(limit)}`, { until: now + LIMIT_NOTE_MS })
    }
    if (nowMin >= hours.start) {
      const tomorrow = addDays(today, 1)
      const soonest = deadlineTasks(tasks)
        .filter((t) => t.due === today || t.due === tomorrow)
        .sort((a, b) => a.due.localeCompare(b.due))
      for (const t of soonest) add(`deadline:${t.id}:${today}`, 'deadline', t.title, t.due === today ? ' due today' : ' due tomorrow', { taskId: t.id })
    }
  }
  return items
}

// Heads-ups that no longer make sense leave quietly: marked seen without ever showing. A block that
// moved (another time or day), went, is done or is for later; a late once you're on its task after all.
export function expireNotes(inbox, { now, tasks, due, activeId = null, timerTaskId = null, lastWorked = {} }) {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const startMs = (hm) => midnightOf(now) + hmToMin(hm) * 60000
  let changed = false
  const items = inbox.items.map((i) => {
    if (i.seen || levelOf(i) !== 'note') return i
    const t = i.taskId ? byId.get(i.taskId) : null
    const moved = t && i.data?.start !== undefined && (t.start !== i.data.start || t.day !== i.day)
    const touched = t && i.kind === 'late' &&
      (t.id === activeId || t.id === timerTaskId || (lastWorked[t.id] ?? 0) >= startMs(i.data.start))
    const stale =
      (i.until && now >= i.until) ||
      (i.taskId && (!t || t.done || saidLater(t) || moved || touched)) ||
      (i.kind === 'plan' && !due?.plan) ||
      (i.kind === 'tally' && !due?.tally)
    if (!stale) return i
    changed = true
    return { ...i, seen: true }
  })
  return changed ? { ...inbox, items } : inbox
}

// The drift clock: how long you've been using Chrome with nothing going to a task.
// { day, at, lastUse, offMs, quietUntil, notToday }, in storage, stepped every tick.
export function emptyClock(now, today) {
  return { day: today, at: now, lastUse: now, offMs: 0, quietUntil: 0, notToday: false }
}

// Whether time is going to a task right now: the timer runs, the page in use is a task's site or a
// helper, or you left a task's sites less than 7 minutes ago (the helper question's window).
export function onTaskNow(track, timer, obs, ctx) {
  if (timer?.runningSince) return true
  if (track.paused) return false
  const url = obs?.page?.url
  if (url) {
    const kind = classify(url, track, ctx).kind
    if (kind === 'task' || kind === 'helper') return true
  }
  return Boolean(track.hop) && ctx.now - track.hop.start < HOP_MS
}

// 20 minutes with no use is a break, whether Chrome sat open (ticks that weren't in use) or was
// closed or asleep (no ticks at all, then one in use): the stretch starts over, and the gap adds nothing.
export function driftStep(clock, { now, today, onTask, using, paused }) {
  const c = !clock || clock.day !== today ? emptyClock(now, today) : { ...clock }
  const step = Math.max(0, Math.min(now - c.at, MAX_STEP_MS))
  const away = now - (c.lastUse ?? c.at) >= RESET_MS
  if (onTask) c.offMs = 0
  else if (paused) {
    // Pause stops the counting, and the drift clock with it.
  } else if (away) {
    c.offMs = 0
    if (using) c.lastUse = now
  } else if (using) {
    c.offMs += step
    c.lastUse = now
  }
  c.at = now
  return c
}

export function driftDue(clock, { settings, island, now, nowMin, tasks, today, openDrift }) {
  if (!(settings.driftMin > 0) || !island || openDrift || clock.notToday || now < clock.quietUntil) return false
  if (clock.offMs < settings.driftMin * 60000) return false
  const hours = dayHours(settings)
  if (nowMin < hours.start || nowMin >= hours.end) return false
  // Untimed ones and those for later are for whenever: with nothing else left there's nothing to drift from.
  return todayTasks(tasks, today).some((t) => !t.done && t.start && !saidLater(t))
}

export function driftItem(clock, { now, today, tasks, timer, nowMin }) {
  return {
    id: `drift:${now}`,
    kind: 'drift',
    day: today,
    at: now,
    open: true,
    before: '',
    strong: duration(clock.offMs / 1000),
    after: ' off your tasks',
    taskId: nowAndNext(tasks, timer, today, nowMin).now?.id ?? null,
    data: { offMin: Math.round(clock.offMs / 60000) },
  }
}

// Every answer starts the stretch over; a break also keeps it quiet for 30 minutes, Not today for the day.
export function answerDrift(clock, answer, now) {
  const c = { ...clock, offMs: 0 }
  if (answer === 'break') c.quietUntil = now + BREAK_MS
  if (answer === 'not-today') c.notToday = true
  return c
}

const ASK_ORDER = ['start', 'review', 'drift']

// What the page in use shows now: one ask and one heads-up at most. A first showing waits while a video
// plays, and only one new interruption gets through every 10 minutes; `soon` and `limit` skip both rules, and so
// does `start`, the check-in you asked for at the gate.
// `shown` lists the first showings (the background marks them shown), `interrupt` whether one counts
// against the cap.
export function present(inbox, { now, today, playing }) {
  const items = (inbox?.items ?? []).filter((i) => i.day === today)
  let capFree = !playing && now - (inbox?.lastInterrupt ?? 0) >= CAP_MS
  const shown = []
  let interrupt = false

  const asks = items
    .filter((i) => i.open && levelOf(i) === 'ask' && !(i.laterUntil > now))
    .sort((a, b) => ASK_ORDER.indexOf(a.kind) - ASK_ORDER.indexOf(b.kind) || b.at - a.at)
  let ask = null
  for (const i of asks) {
    if (i.shownAt) { ask = i; break }
    if (i.kind === 'start') {
      ask = i
      shown.push(i.id)
      break
    }
    if (capFree) {
      ask = i
      shown.push(i.id)
      interrupt = true
      capFree = false
      break
    }
  }

  const notes = items.filter((i) => levelOf(i) === 'note')
  const newest = (list) => list.map((i, n) => [i, n]).sort(([a, x], [b, y]) => (b.shownAt ?? b.at) - (a.shownAt ?? a.at) || y - x)[0]?.[0] ?? null
  let note = newest(notes.filter((i) => i.shownAt && now - i.shownAt < NOTE_MS))
  if (!note) {
    const waiting = notes.filter((i) => !i.seen && !i.shownAt)
    const next = newest(waiting.filter((i) => KINDS[i.kind].urgent)) ?? newest(waiting)
    const urgent = next && KINDS[next.kind].urgent
    if (next && (urgent || capFree)) {
      note = next
      shown.push(next.id)
      if (!urgent) interrupt = true
    }
  }
  return { ask, note, shown, interrupt }
}
