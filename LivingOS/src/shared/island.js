// The island's view: everything the corner of a page shows, worked out in the background and sent to
// the page ready to draw (the content script can't import this code, so it only renders).
import { colorHex } from './colors.js'
import { duration, plural } from './format.js'
import { limitLeftSec } from './gateFlow.js'
import { plannedSeconds } from './plan.js'
import { classify, heldSeconds } from './productive.js'
import { canTomorrow, reviewTasks } from './review.js'
import { hostOf, matchDomain } from './sites.js'
import { distractedSeconds, normalizeDay, productiveSeconds } from './store.js'
import { nowAndNext, todayTasks } from './tasks.js'
import { matchingTasks } from './tasksites.js'

const STATES = {
  counting: 'Counting',
  idle: 'Not counting',
  paused: 'Paused',
  helper: 'Counting',
  hop: 'Side trip',
  timer: 'Timer',
  'timer-paused': 'Timer paused',
  rest: 'Not counting',
  distract: 'Distracted',
}

// The listed site with a focus mode: its island offers a visit for a task (a task pass) instead of the timer.
const VISITS = ['youtube.com']

const NO_NOTICE = { ask: null, note: null }

// What the page in `tabId` at `url` shows, or null for nothing. Every web page has an island: a
// task's sites count, a listed site shows what's left of the day's limit, and everywhere else a quiet
// one shows the day so far and today's tasks to start the timer for.
//   ctx          the same context step() takes (tasks, distraction list, settings.island, now), limitSec, and
//                ai: whether a Gemini key is saved, so "Tell LivingOS" is offered
//   dismissedAt  when × was pressed in this tab: hidden until a newer arrival, question or timer
//   spots        the corner chosen per site: { host: 'br'|'bl'|'tr'|'tl' }
//   ask          the "Done?" question's state (plan.js nextAsk), asked on every tab
//   notice       from the inbox (notices.js present): { ask, note }, the review or drift check on every
//                tab, a heads-up only on the page in use
export function islandView({ tabId, url, track, timer, day, ctx, dismissedAt = 0, spots = {}, ask = null, notice = NO_NOTICE }) {
  const host = hostOf(url)
  if (!ctx.island || !host) return null
  const note = noteView(notice?.note, ctx)
  const latest = Math.max(track.arrival?.at ?? 0, track.question?.at ?? 0, timer?.startedAt ?? 0, ask?.open?.at ?? 0, notice?.ask?.shownAt ?? 0, note?.at ?? 0)
  if (dismissedAt > latest) return null
  const question = questionView(track.question, tabId, ctx) ?? doneQuestion(ask, ctx) ?? noticeQuestion(notice?.ask, day, ctx, timer)

  let mode = null
  let taskId = null
  let kind = null
  if (timer) {
    mode = timer.runningSince ? 'timer' : 'timer-paused'
    taskId = timer.taskId
  } else {
    const c = classify(url, track, ctx)
    kind = c.kind
    if (c.kind === 'task') {
      taskId = c.taskId
      mode = track.paused ? 'paused' : track.seen?.page?.tabId === tabId ? 'counting' : 'idle'
    } else if (c.kind === 'helper') {
      taskId = c.taskId
      mode = track.paused ? 'paused' : 'helper'
    } else if (c.kind === 'other' && track.hop && (track.seen?.page?.tabId === tabId || track.question?.tabId === tabId)) {
      taskId = track.hop.taskId
      mode = 'hop'
    }
  }
  const task = mode && ctx.tasks.find((t) => t.id === taskId)
  const spot = spots[host] ?? 'br'
  if (!task) return quietView(kind === 'distract', Boolean(matchDomain(host, VISITS)), day, ctx, spot, question, note)

  let seconds = (day?.tasks?.[taskId] ?? 0) + heldSeconds(track, taskId)
  if (timer?.runningSince) seconds += Math.max(0, (ctx.now - timer.runningSince) / 1000)
  const plannedSec = plannedSeconds(task)
  const done = Boolean(task.done)
  // No Done here: a task marks itself done once its planned time is in, and the schedule's tick, once
  // the block is over, is yours. A done task's sites still count today.
  const state = done && (mode === 'counting' || mode === 'helper') ? 'Done' : STATES[mode]

  const matches = timer ? [] : matchingTasks(url, ctx.tasks, { sites: ctx.sites, today: ctx.today })
  const choices =
    matches.length >= 2
      ? matches.map(({ task: t, group }) => ({ id: t.id, title: t.title, color: colorHex(t.color), minutes: duration(day?.tasks?.[t.id] ?? 0), group }))
      : []
  const buttons = timer
    ? [timer.runningSince ? 'pause' : 'resume', 'stop']
    : [mode === 'paused' ? 'resume' : 'pause', ...(choices.length ? ['switch'] : [])]

  return {
    mode,
    taskId,
    title: task.title,
    color: colorHex(task.color),
    minutes: duration(seconds),
    planned: plannedSec ? `of ${duration(plannedSec)} planned` : '',
    progress: plannedSec ? Math.round((seconds / plannedSec) * 100) / 100 : 0, // whole percents: a new view only when it looks new
    state,
    label: `${task.title}, ${plural(Math.floor(seconds / 60), 'minute')} today, ${state.toLowerCase()}`,
    arriveAt: track.arrival?.tabId === tabId ? track.arrival.at : 0,
    question,
    note,
    choices,
    starts: [],
    buttons,
    ai: Boolean(ctx.ai),
    spot,
    done,
  }
}

// The island where nothing counts: quiet, with today's productive time, and today's open tasks for its
// card to start the timer for. None is picked for you: a book has no site, so nothing here can guess.
// On a listed site it counts down what's left of the day's limit; past it, today's distracted time.
function quietView(distract, visits, day, ctx, spot, question, note) {
  const d = day ?? normalizeDay(null)
  const seconds = distract ? distractedSeconds(d) : productiveSeconds(d)
  const starts = todayTasks(ctx.tasks, ctx.today)
    .filter((t) => !t.done)
    .map((t) => ({ id: t.id, title: t.title, color: colorHex(t.color), at: t.start ?? 'Untimed' }))
  const mins = plural(Math.floor(seconds / 60), 'minute')
  const left = distract ? limitLeftSec((ctx.limitSec ?? 0) / 60, seconds) : 0
  const label = left > 0 ? `${duration(left)} left of today's ${duration(ctx.limitSec)} limit` : `Distracted, ${mins} today`
  return {
    mode: distract ? 'distract' : 'rest',
    taskId: null,
    title: '',
    color: null,
    minutes: duration(left || seconds),
    planned: !distract ? 'productive today' : left > 0 ? `left of ${duration(ctx.limitSec)}` : 'distracted today',
    progress: 0,
    state: distract ? STATES.distract : STATES.rest,
    label: distract ? label : `Not counting here, ${mins} productive today`,
    arriveAt: 0,
    question,
    note,
    choices: [],
    starts,
    visit: distract && visits, // a pick starts a visit for that task, not the timer
    buttons: starts.length ? ['start'] : [],
    ai: Boolean(ctx.ai),
    spot,
    done: false,
  }
}

// "Done with Read chapter 3?": asked once when a task's planned time is in with the timer, on every
// tab until it's answered or the task is done.
function doneQuestion(ask, ctx) {
  const id = ask?.open?.taskId
  const task = id && ctx.tasks.find((t) => t.id === id && !t.done)
  if (!task) return null
  return { id: `done:${id}`, kind: 'done', before: 'Done with ', strong: task.title, after: '?', yes: 'Done', no: 'Not yet' }
}

// The open question, worded for the page it was asked on; null on other pages.
function questionView(q, tabId, ctx) {
  if (!q || q.tabId !== tabId) return null
  if (q.kind === 'helper') {
    const title = ctx.tasks.find((t) => t.id === q.taskId)?.title ?? ''
    return { id: q.id, kind: q.kind, before: 'Helping with ', strong: title, after: '?', yes: 'Yes', no: 'No' }
  }
  if (q.kind === 'away') {
    return { id: q.id, kind: q.kind, before: 'Away ', strong: duration((q.to - q.from) / 1000), after: '. Count it?', yes: 'Count it', no: 'Skip' }
  }
  return { id: q.id, kind: q.kind, before: 'Still watching?', strong: '', after: '', yes: 'Yes', no: null }
}

// A heads-up: the line and its one action. `at` is when it first showed (it folds 8 s later).
function noteView(item, ctx) {
  if (!item) return null
  const task = item.taskId ? ctx.tasks.find((t) => t.id === item.taskId) : null
  let action = null
  if (item.kind === 'soon' || item.kind === 'late') {
    if (task) action = task.sites?.length ? { key: 'open', label: 'Open' } : { key: 'timer', label: 'Start timer' }
  } else if (item.kind === 'plan') action = { key: 'plan', label: 'Plan' }
  else if (item.kind === 'tally') action = { key: 'tally', label: 'Open' }
  return { id: item.id, kind: item.kind, at: item.shownAt ?? item.at, before: item.before, strong: item.strong, after: item.after, action }
}

// The inbox's asks: "45m off your tasks. What happened?", "Day's ending. 3 open" and, after Start 2 minutes
// at the gate, "2 minutes in. Keep going?".
function noticeQuestion(item, day, ctx, timer) {
  if (!item) return null
  if (item.kind === 'start') {
    return { id: item.id, kind: 'start', before: '2 minutes in. ', strong: 'Keep going?', after: '', yes: 'Keep going', no: 'Take a break' }
  }
  if (item.kind === 'drift') {
    // Back to the task named when it asked, or, if that one went, the one on now.
    const task = (item.taskId && ctx.tasks.find((t) => t.id === item.taskId && !t.done)) || nowAndNext(ctx.tasks, timer, ctx.today, ctx.nowMin).now
    const choices = [
      { key: 'break', label: 'Taking a break' },
      { key: 'came-up', label: 'Something came up' },
      ...(task ? [{ key: 'back', label: `Back to ${task.title}` }] : []),
    ]
    return { id: item.id, kind: 'drift', before: '', strong: item.strong, after: item.after, prompt: 'What happened?', choices, more: { key: 'not-today', label: 'Not today' } }
  }
  if (item.kind === 'review') {
    const open = reviewTasks(ctx.tasks, ctx.today)
    if (!open.length) return null
    const d = day ?? normalizeDay(null)
    return {
      id: item.id,
      kind: 'review',
      before: "Day's ending. ",
      strong: `${open.length} open`,
      after: '',
      yes: 'Review',
      no: 'Later',
      numbers: `${duration(productiveSeconds(d))} productive, ${duration(distractedSeconds(d))} distracted`,
      tasks: open.map((t) => ({ id: t.id, title: t.title, color: colorHex(t.color), minutes: duration(d.tasks?.[t.id] ?? 0), tomorrow: canTomorrow(t) })),
    }
  }
  return null
}
