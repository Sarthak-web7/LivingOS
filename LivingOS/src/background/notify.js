// Notifications in the background: runs inside counter.tick after the counting step. Works out what's
// due (shared/notices.js), steps the drift clock, opens and settles the evening review, sends Windows
// notifications while Chrome isn't in front, and handles the answers from the island and the dashboard.
// Call these only from inside run().
//
// Storage (local): inbox ({ items, lastInterrupt }: the dashboard reads it), driftClock (not read by pages).
import { dayKey } from '../shared/dates.js'
import {
  KINDS, addItems, answerDrift, closeItem, driftDue, driftItem, driftStep, dueNotices, emptyClock, emptyInbox,
  expireNotes, markSeen, onTaskNow, present, prune, refreshLines, settleOff,
} from '../shared/notices.js'
import { canTomorrow, reviewOpen, reviewTasks, tomorrowSlot } from '../shared/review.js'
import { ritualDue, saveRitual } from '../shared/ritual.js'
import { getSettings } from '../shared/settings.js'
import { distractedSeconds } from '../shared/store.js'
import { getTasks, nowAndNext, patchTask, setDone } from '../shared/tasks.js'

const DRIFT_ANSWERS = ['break', 'came-up', 'back', 'not-today', 'dismiss']
const LATER_MS = 1_800_000
const START_CHECK_MS = 120_000 // "Start 2 minutes" asks "Keep going?" this long after the start

let refusedOnce = false

async function read() {
  const got = await chrome.storage.local.get(['inbox', 'driftClock', 'ritual', 'lastWorked', 'startCheck'])
  return {
    inbox: got.inbox ?? emptyInbox(), clock: got.driftClock ?? null, ritual: got.ritual ?? {}, lastWorked: got.lastWorked ?? {},
    startCheck: got.startCheck ?? null,
  }
}

const writeInbox = (inbox) => chrome.storage.local.set({ inbox })

function patchItem(inbox, id, patch) {
  return { ...inbox, items: inbox.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }
}

// Windows notifications for what Chrome can't show you: only with no Chrome window in front.
async function toSystem(inbox, settings, front, now) {
  if (front || !settings.systemNotify || !chrome.notifications) return inbox
  const due = inbox.items.filter((i) => KINDS[i.kind]?.system && !i.seen && !i.sysAt && (i.open || i.until > now))
  if (!due.length) return inbox
  // Marked first: if Windows refuses, this doesn't retry every tick.
  let next = inbox
  for (const i of due) next = patchItem(next, i.id, { sysAt: now })
  for (const i of due) {
    try {
      await chrome.notifications.create(i.id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon128.png'),
        title: i.strong,
        message: `${i.before}${i.strong}${i.after}`.trim(),
        priority: i.kind === 'soon' ? 2 : 1,
      })
    } catch (error) {
      if (!refusedOnce) console.warn('[LivingOS] notification refused:', error)
      refusedOnce = true
    }
  }
  return next
}

// One tick's worth of notifications. `s` is counter's loaded state after the step, `obs` what was seen,
// `day` today's record, `front` whether a Chrome window has the focus. Returns the inbox.
export async function update({ s, obs, day, front }) {
  const { now, today, nowMin, tasks } = s.ctx
  const settings = await getSettings()
  const got = await read()
  const before = JSON.stringify(got.inbox)
  let inbox = prune(got.inbox, today)

  const due = ritualDue({ ritual: got.ritual, settings, tasks, now, today })
  inbox = addItems(inbox, dueNotices({
    tasks, settings, due, now, today, nowMin,
    lastWorked: got.lastWorked, activeId: s.track.active, timerTaskId: s.timer?.taskId ?? null,
    distractedSec: distractedSeconds(day),
  }))

  // The drift clock, and the check it opens. Time on LivingOS's own pages (planning, the list) holds it.
  const onTask = onTaskNow(s.track, s.timer, obs, s.ctx)
  let clock = driftStep(got.clock ?? emptyClock(now, today), {
    now, today, onTask, using: Boolean(obs.page) || Boolean(obs.active), paused: Boolean(s.track.paused) || Boolean(obs.own),
  })
  const openDrift = inbox.items.find((i) => i.kind === 'drift' && i.open && i.day === today)
  if (openDrift && onTask) {
    inbox = closeItem(inbox, openDrift.id, 'went-back', now)
    clock = answerDrift(clock, 'went-back', now)
  } else if (driftDue(clock, { settings, island: s.ctx.island, now, nowMin, tasks, today, openDrift: Boolean(openDrift) })) {
    inbox = addItems(inbox, [driftItem(clock, { now, today, tasks, timer: s.timer, nowMin })])
  }

  // Two minutes after "Start 2 minutes" on the gate: "Keep going?". A check left from another day goes.
  const check = got.startCheck
  if (check && (check.day !== today || now - check.at >= START_CHECK_MS)) {
    if (check.day === today) {
      inbox = addItems(inbox, [{
        id: `start:${now}`, kind: 'start', day: today, at: now, open: true, taskId: check.taskId,
        before: '2 minutes in. ', strong: 'Keep going?', after: '',
      }])
    }
    await chrome.storage.local.remove('startCheck')
  }

  // The evening review: open while a task planned today is still open, settled when none is.
  const reviewId = `review:${today}`
  const open = reviewTasks(tasks, today)
  const review = inbox.items.find((i) => i.id === reviewId)
  if (!review && settings.remindReview && open.length && reviewOpen(settings, now)) {
    inbox = addItems(inbox, [{ id: reviewId, kind: 'review', day: today, at: now, open: true, before: '', strong: "Day's ending", after: `. ${open.length} open` }])
  } else if (review?.open && !open.length) {
    inbox = closeItem(inbox, reviewId, 'settled', now)
  } else if (review?.open && review.after !== `. ${open.length} open`) {
    inbox = patchItem(inbox, reviewId, { after: `. ${open.length} open` })
  }

  // Seen on the dashboard already: the review doesn't go to Windows after that.
  const seenReview = inbox.items.find((i) => i.id === reviewId && !i.seen)
  if (seenReview && got.ritual.reviewSeen === today) inbox = patchItem(inbox, reviewId, { seen: true })

  inbox = expireNotes(inbox, { now, tasks, due, activeId: s.track.active, timerTaskId: s.timer?.taskId ?? null, lastWorked: got.lastWorked })
  inbox = settleOff(inbox, settings, now)
  inbox = refreshLines(inbox, nowMin)
  inbox = await toSystem(inbox, settings, front, now)

  if (JSON.stringify(inbox) !== before) await writeInbox(inbox)
  await chrome.storage.local.set({ driftClock: clock })
  return inbox
}

// What the page in use shows now. Marks first showings as shown and seen, and the cap as used.
export async function presentNow(inbox, { now, today, playing }) {
  const r = present(inbox, { now, today, playing })
  if (!r.shown.length) return { ask: r.ask, note: r.note }
  let next = inbox
  for (const id of r.shown) next = patchItem(next, id, { shownAt: now, seen: true })
  if (r.interrupt) next = { ...next, lastInterrupt: now }
  await writeInbox(next)
  const fresh = (i) => (i ? next.items.find((x) => x.id === i.id) : null)
  return { ask: fresh(r.ask), note: fresh(r.note) }
}

// An ask already shown on the page in use also shows on the other tabs; nothing new is shown there.
export function shownAsk(inbox, { now, today }) {
  return present(inbox, { now, today, playing: true }).ask
}

async function openUrl(url) {
  const tab = await chrome.tabs.create({ url, active: true })
  if (tab?.windowId != null) chrome.windows?.update?.(tab.windowId, { focused: true })?.catch?.(() => {})
}

const siteOf = (task) => (task?.sites?.[0] ? `https://${task.sites[0]}` : null)

// You put a task off in the overlay's chat: the drift check rests, as after "Taking a break" (an open one is
// answered with that).
export async function restDrift({ now, today }) {
  const { inbox, clock } = await read()
  const open = inbox.items.find((i) => i.kind === 'drift' && i.open && i.day === today)
  if (open) await writeInbox(closeItem(inbox, open.id, 'break', now))
  await chrome.storage.local.set({ driftClock: answerDrift(clock?.day === today ? clock : emptyClock(now, today), 'break', now) })
}

// A press on a notice, from the island or the dashboard. `s` is counter's state. Returns
// { timerStart: taskId } when the timer should start for a task, else null.
export async function act(msg, s) {
  const { now, today, tasks } = s.ctx
  const { inbox: stored, clock: storedClock } = await read()
  let inbox = stored
  const item = msg.id ? inbox.items.find((i) => i.id === msg.id) : null
  const taskOf = (i) => (i?.taskId ? tasks.find((t) => t.id === i.taskId) : null)
  let result = null

  if (msg.action === 'seen') {
    await writeInbox(markSeen(inbox))
    return null
  }

  if (msg.action === 'note' && item) {
    const task = taskOf(item)
    if (msg.op === 'open' && siteOf(task)) await openUrl(siteOf(task))
    if (msg.op === 'timer' && task) result = { timerStart: task.id }
    if (msg.op === 'plan') await openUrl(chrome.runtime.getURL('newtab.html#/plan'))
    if (msg.op === 'tally') await openUrl(chrome.runtime.getURL('newtab.html#/?tally=1'))
    await writeInbox(markSeen(inbox, [item.id]))
    return result
  }

  if (msg.action === 'drift' && item?.kind === 'drift' && item.open && DRIFT_ANSWERS.includes(msg.answer)) {
    inbox = closeItem(inbox, item.id, msg.answer, now)
    const clock = answerDrift(storedClock ?? emptyClock(now, today), msg.answer, now)
    await chrome.storage.local.set({ inbox, driftClock: clock })
    if (msg.answer === 'back') {
      const own = taskOf(item)
      const task = own && !own.done ? own : nowAndNext(tasks, s.timer, today, s.ctx.nowMin).now
      if (siteOf(task)) await openUrl(siteOf(task))
      else if (task) result = { timerStart: task.id }
    }
    return result
  }

  if (msg.action === 'start' && item?.kind === 'start' && item.open && ['yes', 'no'].includes(msg.answer)) {
    await writeInbox(closeItem(inbox, item.id, msg.answer, now))
    return msg.answer === 'no' ? { timerStop: true } : null
  }

  if (msg.action === 'review') {
    const settings = await getSettings()
    const list = reviewTasks(tasks, today)
    const moveOne = async (task) => {
      if (!task || !canTomorrow(task)) return
      const all = await getTasks()
      await patchTask(task.id, tomorrowSlot(task, all, today, settings))
    }
    if (msg.op === 'done' && list.some((t) => t.id === msg.taskId)) await setDone(msg.taskId, true)
    if (msg.op === 'tomorrow') await moveOne(list.find((t) => t.id === msg.taskId))
    if (msg.op === 'all') for (const t of list) await moveOne(t)
    if (msg.op === 'later') await writeInbox(patchItem(inbox, `review:${today}`, { laterUntil: now + LATER_MS }))
    return null
  }
  return null
}

// A click on a Windows notification: opens what the list's action would.
export async function clicked(id) {
  const { inbox } = await read()
  const item = inbox.items.find((i) => i.id === id)
  if (!item) return
  chrome.notifications?.clear(id)
  await writeInbox(markSeen(inbox, [id]))
  const page = (hash) => chrome.runtime.getURL(`newtab.html${hash}`)
  if (item.kind === 'soon' || item.kind === 'late') {
    const tasks = await getTasks()
    await openUrl(siteOf(tasks.find((t) => t.id === item.taskId)) ?? page(''))
  } else if (item.kind === 'plan') {
    await saveRitual({ planSeen: dayKey(Date.now()) })
    await openUrl(page('#/plan'))
  } else if (item.kind === 'tally') {
    await openUrl(page('#/?tally=1'))
  } else if (item.kind === 'review') {
    await openUrl(page('#/?review=1'))
  }
}
