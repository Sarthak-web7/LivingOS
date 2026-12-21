// The island's view: everything the corner of a page shows, worked out in the background and sent to
// the page ready to draw (the content script can't import this code, so it only renders).
import { colorHex } from './colors.js'
import { duration, plural } from './format.js'
import { plannedSeconds } from './plan.js'
import { classify, heldSeconds } from './productive.js'
import { hostOf, matchDomain } from './sites.js'
import { distractedSeconds, normalizeDay, productiveSeconds } from './store.js'
import { nowAndNext } from './tasks.js'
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

// Sites behind the gate have no island, except these: tutorials and lectures live on YouTube.
const GATED_WITH_ISLAND = ['youtube.com']

// What the page in `tabId` at `url` shows, or null for nothing. Every web page has an island except the
// sites behind the gate (YouTube keeps it): a task's sites count, and everywhere else a quiet one
// shows the day so far and the task on now.
//   ctx          the same context step() takes (tasks, distraction list, settings.island, now)
//   dismissedAt  when × was pressed in this tab: hidden until a newer arrival, question or timer
//   spots        the corner chosen per site: { host: 'br'|'bl'|'tr'|'tl' }
export function islandView({ tabId, url, track, timer, day, ctx, dismissedAt = 0, spots = {} }) {
  const host = hostOf(url)
  if (!ctx.island || !host) return null
  if (matchDomain(host, ctx.sites) && !matchDomain(host, GATED_WITH_ISLAND)) return null
  const latest = Math.max(track.arrival?.at ?? 0, track.question?.at ?? 0, timer?.startedAt ?? 0)
  if (dismissedAt > latest) return null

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
  if (!task) return quietView(kind === 'distract', day, ctx, spot)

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
    question: questionView(track.question, tabId, ctx),
    choices,
    buttons,
    spot,
    done,
  }
}

// The island where nothing counts: quiet, with today's productive time and the task on now, which
// its card can start a timer for. On a distracting site it shows today's distracted time instead.
function quietView(distract, day, ctx, spot) {
  const d = day ?? normalizeDay(null)
  const seconds = distract ? distractedSeconds(d) : productiveSeconds(d)
  const now = nowAndNext(ctx.tasks, null, ctx.today, ctx.nowMin).now
  const mins = plural(Math.floor(seconds / 60), 'minute')
  return {
    mode: distract ? 'distract' : 'rest',
    taskId: now?.id ?? null,
    title: now?.title ?? '',
    color: now ? colorHex(now.color) : null,
    minutes: duration(seconds),
    planned: distract ? 'distracted today' : 'productive today',
    progress: 0,
    state: distract ? STATES.distract : STATES.rest,
    label: distract ? `Distracted, ${mins} today` : `Not counting here, ${mins} productive today`,
    arriveAt: 0,
    question: null,
    choices: [],
    buttons: now ? ['start'] : [],
    spot,
    done: false,
  }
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
