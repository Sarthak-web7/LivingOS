// Productive time in the background: watches the pages, steps the counting (shared/productive.js),
// writes the time and keeps every island up to date. Call these only from inside run().
//
// Storage:
//   local    track (the counting's state), timer, lastWorked, islandSpots (corner per site),
//            doneAsk (the "Done?" question: plan.js nextAsk); inbox and driftClock belong to notify.js
//   session  beats ({ tabId: { frameId: Beat } }, the pages' heartbeats), dismissed ({ tabId: ms })
import { dayKey } from '../shared/dates.js'
import { activeElsewhere, beatMatters, pickPage } from '../shared/engage.js'
import { islandView } from '../shared/island.js'
import { nextAsk, planReached, timeIn } from '../shared/plan.js'
import { answer, emptyTrack, pause, pin, resume, step, taskPassesOf, timerStart } from '../shared/productive.js'
import { getSettings } from '../shared/settings.js'
import { hostOf } from '../shared/sites.js'
import { dayStoreKey, normalizeDay } from '../shared/store.js'
import { getTasks, setDone, updateTasks } from '../shared/tasks.js'
import { updateDay, writeSpans } from './day.js'
import * as notify from './notify.js'

const IDLE_SEC = 120

// The view last pushed to each tab, as JSON, so an unchanged one isn't sent again. Losing it when the
// worker stops only costs one extra push.
const sent = new Map()

const isWeb = (url) => /^https?:\/\//.test(url ?? '')
const minuteOfDay = (ms) => (ms - new Date(ms).setHours(0, 0, 0, 0)) / 60000

async function load(now) {
  const [local, session, settings, tasks] = await Promise.all([
    chrome.storage.local.get(['track', 'timer', 'lastWorked', 'islandSpots', 'doneAsk', 'passes', 'ai']),
    chrome.storage.session.get(['beats', 'dismissed']),
    getSettings(),
    getTasks(),
  ])
  const today = dayKey(now)
  return {
    track: local.track ?? emptyTrack(now, today),
    timer: local.timer ?? null,
    spots: local.islandSpots ?? {},
    doneAsk: local.doneAsk ?? null,
    beats: session.beats ?? {},
    dismissed: session.dismissed ?? {},
    ctx: {
      now,
      today,
      nowMin: minuteOfDay(now),
      tasks,
      sites: settings.sites,
      island: settings.island !== false,
      ai: Boolean(local.ai?.on),
      limitSec: settings.budgetMin * 60,
      lastWorked: local.lastWorked ?? {},
      taskPasses: taskPassesOf(local.passes, now),
    },
  }
}

// The active tab of each window that isn't minimized, and what Chrome says about you being there.
async function observe(beats, now) {
  let windows = []
  try {
    windows = await chrome.windows.getAll({ populate: true })
  } catch {
    // no windows (Chrome is closing)
  }
  const idle = await chrome.idle.queryState(IDLE_SEC)
  const candidates = []
  for (const w of windows) {
    if (w.state === 'minimized') continue
    const tab = w.tabs?.find((t) => t.active)
    if (!tab || !isWeb(tab.url)) continue
    candidates.push({ tabId: tab.id, url: tab.url, focused: Boolean(w.focused), audible: Boolean(tab.audible), frames: beats[tab.id] ?? {} })
  }
  const page = pickPage(candidates, idle, now)
  const active = page !== null || activeElsewhere(windows, idle)
  const front = windows.some((w) => w.focused)
  // LivingOS's own page in front (the dashboard, the planner): the drift clock holds there.
  const base = chrome.runtime?.getURL?.('') ?? ''
  const frontUrl = windows.find((w) => w.focused && w.state !== 'minimized')?.tabs?.find((t) => t.active)?.url ?? ''
  const own = Boolean(base) && frontUrl.startsWith(base)
  return { obs: { page, active, idle, own }, candidates, front }
}

async function today(key) {
  const storeKey = dayStoreKey(key)
  const got = await chrome.storage.local.get(storeKey)
  return normalizeDay(got[storeKey])
}

const NO_NOTICE = { ask: null, note: null }

// A tab's view. The ask shows on every tab; a heads-up only on the page in use.
const viewFor = (s, day, tabId, url) =>
  islandView({
    tabId, url, track: s.track, timer: s.timer, day, ctx: s.ctx, dismissedAt: s.dismissed[tabId] ?? 0, spots: s.spots, ask: s.doneAsk,
    notice: s.notice ? { ask: s.notice.ask, note: tabId === s.notice.tabId ? s.notice.note : null } : NO_NOTICE,
  })

// Whether a page can show an island at all (a hidden one comes back for a new notice). Not in
// fullscreen, and not where no script of ours reports (the Web Store, a PDF): notices wait for a page
// that can draw them.
const canShow = (s, day, page) =>
  page.script && !page.full &&
  islandView({ tabId: page.tabId, url: page.url, track: s.track, timer: s.timer, day, ctx: s.ctx, dismissedAt: 0, spots: s.spots, ask: s.doneAsk }) !== null

// Sends each visible tab its view when it changed. A tab whose script is gone just misses it.
function pushViews(s, day, candidates) {
  for (const c of candidates) {
    const view = viewFor(s, day, c.tabId, c.url)
    const json = JSON.stringify(view)
    if (sent.get(c.tabId) === json) continue
    sent.set(c.tabId, json)
    chrome.tabs.sendMessage(c.tabId, { type: 'island', view }, { frameId: 0 }).catch(() => sent.delete(c.tabId))
  }
}

// Marks done the tasks whose planned time is in on their own sites (`day` is today's record), and
// returns the task list as it now is.
async function finishPlanned(tasks, day, now) {
  const reached = planReached(tasks, day)
  if (!reached.length) return tasks
  for (const id of reached) await setDone(id, true)
  return tasks.map((t) => (reached.includes(t.id) ? { ...t, done: true, doneAt: now } : t))
}

// Observes, steps, writes and pushes. Returns the state it ended with.
export async function tick() {
  const now = Date.now()
  const s = await load(now)
  const { obs, candidates, front } = await observe(s.beats, now)
  const r = step(s.track, s.timer, obs, s.ctx)
  await writeSpans(r.spans, r.sites)
  await chrome.storage.local.set({ track: r.track, timer: r.timer })
  s.track = r.track
  s.timer = r.timer
  const day = await today(s.ctx.today)
  s.ctx.tasks = await finishPlanned(s.ctx.tasks, day, now)
  // A task whose time is in only with the timer isn't marked: it asks, once.
  const ask = nextAsk(s.doneAsk, s.ctx.tasks, timeIn(s.ctx.tasks, day), s.ctx.today, now)
  if (ask !== s.doneAsk) await chrome.storage.local.set({ doneAsk: ask })
  s.doneAsk = ask
  // Notifications: what's due, the drift check, the review; then what the page in use shows.
  const inbox = await notify.update({ s, obs, day, front })
  const when = { now, today: s.ctx.today }
  const page = obs.page
  s.notice = page && canShow(s, day, page)
    ? { ...(await notify.presentNow(inbox, { ...when, playing: Boolean(page.playing) })), tabId: page.tabId }
    : { ask: notify.shownAsk(inbox, when), note: null, tabId: null }
  pushViews(s, day, candidates)
  return { s, day, candidates }
}

// A heartbeat from one frame of a page. The reply carries the view for the top frame.
export async function beat(msg, sender) {
  const tabId = sender.tab?.id
  if (tabId == null) return { view: null }
  const frameId = sender.frameId ?? 0
  const { beats = {} } = await chrome.storage.session.get('beats')
  const frames = { ...(beats[tabId] ?? {}) }
  const prev = frames[frameId]
  frames[frameId] = {
    visible: Boolean(msg.visible),
    input: Number(msg.input) || 0,
    playing: Boolean(msg.playing),
    playingSince: Number(msg.playingSince) || 0,
    full: Boolean(msg.full),
    url: String(msg.url ?? ''),
    at: Date.now(),
  }
  await chrome.storage.session.set({ beats: { ...beats, [tabId]: frames } })
  // A page full of frames (ads) would otherwise step on every one of their repeats.
  if (frameId !== 0 && !beatMatters(prev, frames[frameId])) return { view: null }
  const { s, day } = await tick()
  if (frameId !== 0) return { view: null }
  const view = viewFor(s, day, tabId, sender.tab.url || msg.url)
  sent.set(tabId, JSON.stringify(view))
  return { view }
}

// The timer's own controls. `op` is 'start' (with taskId), 'pause', 'resume' or 'stop'.
function timerOp(s, op, taskId) {
  const { now } = s.ctx
  const timer = s.timer
  if (op === 'start') return timerStart(s.track, timer, taskId, s.ctx)
  if (!timer) return { track: s.track, timer, spans: [] }
  if (op === 'pause') return { track: s.track, timer: { ...timer, runningSince: null, lastSeen: now }, spans: [] }
  if (op === 'resume') return { track: s.track, timer: timer.runningSince ? timer : { ...timer, runningSince: now, lastSeen: now }, spans: [] }
  return { track: s.track, timer: null, spans: [] }
}

async function addHelper({ taskId, domain }) {
  await updateTasks((tasks) =>
    tasks.map((t) => (t.id === taskId && !(t.helpers ?? []).includes(domain) ? { ...t, helpers: [...(t.helpers ?? []), domain] } : t)),
  )
}

// Applies an op on the up-to-date state, writes it, then steps again so every island shows the result.
async function apply(change) {
  const { s } = await tick()
  const r = await change(s)
  if (!r) return
  await writeSpans(r.spans ?? [], [])
  await chrome.storage.local.set({ track: r.track ?? s.track, timer: r.timer === undefined ? s.timer : r.timer })
  if (r.helper) await addHelper(r.helper)
  await tick()
}

export function timer(op, taskId) {
  return apply((s) => timerOp(s, op, taskId))
}

// A press on a notice (note, drift, review, start, seen): notify.js does it; a Start timer, or the
// timer stopping for "Take a break", comes back here.
async function noticeOp(s, msg) {
  const r = await notify.act(msg, s)
  if (r?.timerStart) return timerOp(s, 'start', r.timerStart)
  if (r?.timerStop) return timerOp(s, 'stop')
  return {}
}

// "Start 2 minutes" on the gate: the task's timer starts, the start counts, and two minutes on the island
// asks "Keep going?" (notify.update turns startCheck into that ask).
export function startBegin({ taskId }) {
  return apply(async (s) => {
    if (!s.ctx.tasks.some((t) => t.id === taskId && !t.done)) return null
    await chrome.storage.local.set({ startCheck: { taskId, at: s.ctx.now, day: s.ctx.today } })
    await updateDay((day) => {
      day.gate.starts += 1
    }, s.ctx.today)
    return timerOp(s, 'start', taskId)
  })
}

// The same presses from the dashboard's list.
export function notice(msg) {
  return apply((s) => noticeOp(s, msg))
}

// The answer to "Done with it?": Done marks the task and stops its timer; Not yet closes the question
// for the day.
async function answerDone(s, { id, choice }) {
  const open = s.doneAsk?.open
  if (!open || id !== `done:${open.taskId}`) return null
  await chrome.storage.local.set({ doneAsk: { ...s.doneAsk, open: null } })
  if (choice !== 'yes') return {}
  await setDone(open.taskId, true)
  return { timer: s.timer?.taskId === open.taskId ? null : s.timer }
}

async function undismiss(s, tabId) {
  const { [tabId]: _undone, ...rest } = s.dismissed
  await chrome.storage.session.set({ dismissed: rest })
  return {}
}

// For the popup: whether × hid the island in `tabId`. Not when it's off in Settings, or on a page that can't have one.
export async function overlayHidden({ tabId, url }) {
  const { s, day } = await tick()
  return { hidden: Boolean(s.ctx.island && hostOf(url)) && !viewFor(s, day, tabId, url) }
}

// The popup's Show: the island comes back in a tab where × hid it.
export function showOverlay({ tabId }) {
  return apply((s) => undismiss(s, tabId))
}

// A press on the island: pause, resume, start (a timer, for the task picked from the quiet island's
// list), stop, dismiss (×) and undismiss (its Undo), pin (Switch), answer, spot (dragged). The only
// way to mark done here is answering "Done with it?"; otherwise that's the schedule's tick.
export function act(msg, sender) {
  const tabId = sender.tab?.id
  const host = hostOf(sender.tab?.url ?? '')
  return apply(async (s) => {
    const { action } = msg
    if (['note', 'drift', 'review'].includes(action)) return noticeOp(s, msg)
    if (action === 'start' && msg.answer) return noticeOp(s, msg) // "Keep going?"; without one it starts a timer
    if (s.timer && ['pause', 'resume', 'stop'].includes(action)) return timerOp(s, action)
    if (action === 'pause') return pause(s.track, s.timer, s.ctx)
    if (action === 'resume') return resume(s.track, s.timer, s.ctx)
    if (action === 'start' && msg.taskId) return timerOp(s, 'start', msg.taskId)
    if (action === 'pin' && host && msg.taskId) return pin(s.track, host, msg.taskId, s.ctx)
    if (action === 'answer' && String(msg.id).startsWith('done:')) return answerDone(s, msg)
    if (action === 'answer') return answer(s.track, { id: msg.id, choice: msg.choice }, s.ctx)
    if (action === 'dismiss' && tabId != null) {
      await chrome.storage.session.set({ dismissed: { ...s.dismissed, [tabId]: s.ctx.now } })
      return {}
    }
    if (action === 'undismiss' && tabId != null) return undismiss(s, tabId)
    if (action === 'spot' && host && ['br', 'bl', 'tr', 'tl'].includes(msg.spot)) {
      await chrome.storage.local.set({ islandSpots: { ...s.spots, [host]: msg.spot } })
      return {}
    }
    return null
  })
}

// Chrome started: time from before it closed wasn't watched.
export async function startup() {
  const { track } = await chrome.storage.local.get('track')
  if (track) await chrome.storage.local.set({ track: { ...track, seen: null } })
}

async function dropTab(tabId, keys) {
  sent.delete(tabId)
  const got = await chrome.storage.session.get(keys)
  const next = {}
  for (const k of keys) {
    if (!got[k] || !(tabId in got[k])) continue
    const { [tabId]: _gone, ...rest } = got[k]
    next[k] = rest
  }
  if (Object.keys(next).length) await chrome.storage.session.set(next)
}

export const tabClosed = (tabId) => dropTab(tabId, ['beats', 'dismissed'])
export const tabLoading = (tabId) => dropTab(tabId, ['beats'])

export function setupIdle() {
  chrome.idle.setDetectionInterval(IDLE_SEC)
}
