// Productive time: who gets each second. Pure functions; the background worker feeds them.
import { dayKey } from './dates.js'
import { hostOf, matchDomain } from './sites.js'
import { pickTask } from './tasksites.js'

// Thresholds (ms), from the design.
export const GRACE_MS = 120_000 // input this recent keeps a page engaged
export const HOP_MS = 420_000 // a stay on another site is asked about at 7 minutes
export const WATCH_MS = 1_200_000 // "Still watching?" after 20 minutes of play with no input
export const AWAY_MIN_MS = 300_000 // away gaps from 5 minutes...
export const AWAY_MAX_MS = 7_200_000 // ...to 2 hours are asked about
export const MAX_STEP_MS = 90_000 // a step credits at most this much: a longer gap means sleep
export const ASLEEP_MS = 180_000 // a running timer unseen this long stops at the last sighting + 30 s
export const ARRIVE_MS = 420_000 // the card opens when you arrive after this long off a task's sites
export const REDEEM_MS = 300_000 // input counts at most this much of "Still watching?"'s held time by itself

// What the background keeps between steps, in storage (the worker can stop at any moment, so every
// value here survives JSON):
//   day, at            the day it belongs to, and the time of the last step
//   seen               the observation made at `at`; the next step credits [at, now) with it
//   active             the task the time is going to
//   hop                time on unknown sites since leaving the active task's sites, held until it settles:
//                      { taskId, start, held: [[from, to, host]] }
//   question           the one open question: { id, kind: 'away'|'helper'|'watch', taskId, tabId, host, at, ... };
//                      `held` is time it holds back, written as other ('n') if it closes uncounted
//   paused             { at, quiet } while you paused counting; quiet is when chrome.idle first said
//                      idle or locked after the press (false until then)
//   pins, noAsk        today's Switch choices ({ host: taskId }) and sites you said No to ({ taskId: [host] })
//   lastActive         the last moment anything in Chrome was in use
//   lastPlace          the task whose own sites that moment was on, or null
//   arrival            the last arrival on a task's sites: { taskId, at, tabId }
//   heard              when you last answered "Still watching?"
export function emptyTrack(now, today) {
  return {
    day: today,
    at: now,
    seen: null,
    active: null,
    hop: null,
    question: null,
    paused: null,
    pins: {},
    noAsk: {},
    lastActive: now,
    lastPlace: null,
    arrival: null,
    heard: 0,
  }
}

// Still taking time: open, or done today (time you keep putting in after Done counts).
const isLive = (ctx, id) => Boolean(id) && ctx.tasks.some((t) => t.id === id && (!t.done || (t.doneAt && dayKey(t.doneAt) === ctx.today)))

// { domain: taskId } for the task passes live at `now` (local `passes`), as classify() reads ctx.taskPasses.
export function taskPassesOf(passes, now) {
  return Object.fromEntries(
    Object.entries(passes ?? {})
      .filter(([, p]) => p.method === 'task' && p.end > now)
      .map(([domain, p]) => [domain, p.taskId]),
  )
}

// What a page is to the counting: 'none' (not a web page), 'distract' (behind the gate), 'task' (a task's
// site; taskId says which), 'helper' (a helper of the active task) or 'other'.
export function classify(url, track, ctx) {
  const host = hostOf(url ?? '')
  if (!host) return { kind: 'none', host: '' }
  // A listed site opened with a task pass at the gate is that task's page for the pass.
  const passDomain = Object.keys(ctx.taskPasses ?? {}).find((d) => matchDomain(host, [d]))
  if (passDomain) return { kind: 'task', host, taskId: ctx.taskPasses[passDomain], pass: true }
  if (matchDomain(host, ctx.sites)) return { kind: 'distract', host }
  const task = pickTask(url, ctx.tasks, { sites: ctx.sites, pins: track.pins, lastWorked: ctx.lastWorked ?? {}, today: ctx.today, nowMin: ctx.nowMin })
  if (task) return { kind: 'task', host, taskId: task.id }
  const active = isLive(ctx, track.active) && ctx.tasks.find((t) => t.id === track.active)
  if (active && matchDomain(host, active.helpers ?? [])) return { kind: 'helper', host, taskId: active.id }
  return { kind: 'other', host }
}

function push(out, from, to, kind, taskId) {
  if (!(to > from)) return
  out.spans.push(taskId ? { from, to, kind, taskId } : { from, to, kind })
}

// Appends [from, to) to a list of held pieces, joining it to the last one when they touch.
function hold(list, from, to, host) {
  if (!(to > from)) return
  const last = list.at(-1)
  if (last && last[1] === from && last[2] === host) last[1] = to
  else list.push(host === undefined ? [from, to] : [from, to, host])
}

const hopCounts = (track, now) => Boolean(track.hop) && now - track.hop.start <= HOP_MS

// Writes the hop's held time as counted ('f' for its task, at the times it happened) or not ('n').
function settleHop(track, out, counted) {
  const hop = track.hop
  if (!hop) return
  for (const [a, b] of hop.held) push(out, a, b, counted ? 'f' : 'n', counted ? hop.taskId : undefined)
  track.hop = null
  if (track.question?.kind === 'helper') track.question = null
}

// Closes the open question without an answer. Time it held is not counted.
function dropQuestion(track, out) {
  const q = track.question
  if (!q) return
  for (const [a, b] of q.held ?? []) push(out, a, b, 'n')
  track.question = null
}

function endActive(track, out, now) {
  settleHop(track, out, hopCounts(track, now))
  if (track.question?.taskId === track.active) dropQuestion(track, out)
  track.active = null
}

// Credits [track.at, now) using what was seen at track.at.
function credit(track, ctx, out) {
  const { now } = ctx
  const from = track.at
  if (!(now > from)) return
  const seen = track.seen
  const page = seen?.page
  if (!page) {
    if (seen?.active) {
      track.lastActive = Math.max(track.lastActive, Math.min(now, from + MAX_STEP_MS))
      track.lastPlace = null
    }
    return
  }
  const end = Math.min(now, from + MAX_STEP_MS, page.until ?? now)
  if (!(end > from)) return
  const c = classify(page.url, track, ctx)
  if (c.kind === 'none') return
  out.sites.push({ from, to: end, host: c.host })
  track.lastActive = end
  track.lastPlace = null
  if (c.kind === 'distract') return push(out, from, end, 'd')
  if (track.paused) return push(out, from, end, 'n')
  if (c.kind === 'task' || c.kind === 'helper') {
    if (c.kind === 'task' && c.taskId === track.active) track.lastPlace = c.taskId
    return creditWork(track, ctx, out, page, c, from, end)
  }
  if (!track.active) return push(out, from, end, 'n')
  if (!track.hop) track.hop = { taskId: track.active, start: from, held: [] }
  hold(track.hop.held, from, end, c.host)
}

// Time on a task's site or a helper. A video playing with no input for 20 minutes stops counting there:
// "Still watching?" holds the later seconds until you answer (or, with the island off, they're 'n').
function creditWork(track, ctx, out, page, c, from, end) {
  let stop = end
  const quietSince = Math.max(page.input || 0, page.playingSince || 0, track.heard || 0)
  const asks = quietSince + WATCH_MS
  // On a task pass the video checks ask "Still on it?" themselves (src/content/video.js).
  if (page.playing && asks < end && !c.pass) stop = Math.max(from, asks)
  push(out, from, stop, 'f', c.taskId)
  if (stop >= end) return
  const q = track.question
  if (q?.kind === 'watch' && q.tabId === page.tabId) return hold(q.held, stop, end)
  if (!q && ctx.island) {
    track.question = { id: `watch:${asks}`, kind: 'watch', taskId: c.taskId, tabId: page.tabId, host: c.host, at: asks, from: asks, held: [] }
    return hold(track.question.held, stop, end)
  }
  push(out, stop, end, 'n')
}

// While a timer exists it has the time: [track.at, now) is 'm' for its task while it runs, except
// seconds on a distracting site ('d'). A paused timer leaves engaged time as 'd' or 'n'.
function creditTimer(track, timer, ctx, out) {
  const { now } = ctx
  if (timer.runningSince && now - timer.lastSeen > ASLEEP_MS) {
    // The computer slept or Chrome was closed: count up to the last sighting plus 30 s, then pause.
    const end = Math.min(now, timer.lastSeen + 30_000)
    if (end > timer.runningSince) {
      push(out, timer.runningSince, end, 'm', timer.taskId)
      timer.accMs += end - timer.runningSince
    }
    timer.runningSince = null
    return
  }
  const from = track.at
  if (!(now > from)) return
  track.lastPlace = null
  let distractedUntil = from
  const page = track.seen?.page
  if (page) {
    const end = Math.min(now, from + MAX_STEP_MS, page.until ?? now)
    const c = end > from ? classify(page.url, track, ctx) : { kind: 'none' }
    if (c.kind !== 'none') {
      out.sites.push({ from, to: end, host: c.host })
      track.lastActive = end
      if (c.kind === 'distract') {
        push(out, from, end, 'd')
        distractedUntil = end
      } else if (!timer.runningSince) push(out, from, end, 'n')
    }
  } else if (track.seen?.active) {
    track.lastActive = Math.max(track.lastActive, Math.min(now, from + MAX_STEP_MS))
  }
  if (!timer.runningSince) return
  const start = Math.max(distractedUntil, timer.runningSince)
  if (now > start) {
    push(out, start, now, 'm', timer.taskId)
    timer.accMs += now - start
  }
}

const leftPage = (q, obs) => (obs.page ? hostOf(obs.page.url) !== q.host : obs.active)

// Reacts to what is seen now: which task is active, hops settling, questions opening and closing.
function react(track, obs, ctx, out) {
  const { now } = ctx
  const page = obs.page

  // Nothing in Chrome for over 2 hours ends the active task.
  if (track.active && now - track.lastActive > AWAY_MAX_MS) {
    endActive(track, out, now)
    track.lastPlace = null
  }

  // Paused: nothing counts and nothing is asked, until your first input on a task site after a
  // quiet stretch (chrome.idle said idle or locked), so a forgotten pause never loses a day. A video
  // playing on through the quiet stretch isn't you coming back.
  if (track.paused) {
    if (obs.idle !== 'active' && !track.paused.quiet) track.paused.quiet = now
    const back = track.paused.quiet && page && page.input > track.paused.quiet && classify(page.url, track, ctx).kind === 'task'
    if (!back) return
    track.paused = null
    track.lastActive = now
  }

  // Questions whose page you left. An unanswered helper question counts as No, with nothing
  // remembered; an away question is skipped.
  const q = track.question
  if ((q?.kind === 'helper' || q?.kind === 'away') && leftPage(q, obs)) {
    if (q.kind === 'helper') {
      settleHop(track, out, false)
      track.active = null
    }
    dropQuestion(track, out)
  }
  // "Still watching?": input on that page counts the held time, up to 5 minutes of it; more, and
  // you were likely away while it played, so it asks as it would after a gap. The video stopping,
  // or another page, drops it.
  if (q?.kind === 'watch' && track.question === q) {
    if (page && page.tabId === q.tabId && page.input > q.from) {
      const heldMs = q.held.reduce((n, [a, b]) => n + b - a, 0)
      if (heldMs <= REDEEM_MS) {
        for (const [a, b] of q.held) push(out, a, b, 'f', q.taskId)
        track.question = null
      } else {
        const from = q.held[0][0]
        const to = q.held.at(-1)[1]
        track.question = { id: `away:${now}`, kind: 'away', taskId: q.taskId, tabId: q.tabId, host: q.host, at: now, from, to, held: q.held }
      }
    } else if (!page || page.tabId !== q.tabId || !page.playing) {
      dropQuestion(track, out)
    }
  }

  const c = page ? classify(page.url, track, ctx) : null

  // Back on the active task's site after 5 minutes to 2 hours with nothing in Chrome.
  if (!track.question && ctx.island && c?.kind === 'task' && track.active && c.taskId === track.active && track.lastPlace === track.active) {
    const gap = now - track.lastActive
    if (gap >= AWAY_MIN_MS && gap <= AWAY_MAX_MS) {
      track.question = { id: `away:${now}`, kind: 'away', taskId: track.active, tabId: page.tabId, host: c.host, at: now, from: track.lastActive, to: now }
    }
  }

  if (c?.kind === 'task') {
    const taskId = c.taskId
    settleHop(track, out, hopCounts(track, now))
    const seenPage = track.seen?.page
    const wasHere = seenPage && classify(seenPage.url, track, ctx).taskId === taskId
    if (!track.question && !wasHere && now - (ctx.lastWorked?.[taskId] ?? 0) > ARRIVE_MS) {
      track.arrival = { taskId, at: now, tabId: page.tabId }
    }
    track.active = taskId
  } else if (c?.kind === 'helper') {
    settleHop(track, out, hopCounts(track, now))
  }

  // A long stay elsewhere: asked about at 7 minutes, on the page you're on then.
  const hop = track.hop
  if (hop && !track.question && now - hop.start >= HOP_MS) {
    const saidNo = c?.kind === 'other' && (track.noAsk[hop.taskId] ?? []).includes(c.host)
    if (!ctx.island || saidNo) {
      settleHop(track, out, false)
      track.active = null
    } else if (c?.kind === 'other' && !page.playing) {
      track.question = { id: `helper:${now}`, kind: 'helper', taskId: hop.taskId, tabId: page.tabId, host: c.host, at: now }
    }
  }
}

// One step: credits the time since the last step, then reacts to `obs` (what is seen now).
// Returns the new track and timer, and the spans and site seconds to write.
export function step(prev, timer, obs, ctx) {
  const track = structuredClone(prev)
  let clock = timer ? structuredClone(timer) : null
  const out = { spans: [], sites: [] }
  const { now } = ctx

  if (clock) creditTimer(track, clock, ctx, out)
  else credit(track, ctx, out)

  if (ctx.today !== track.day) {
    settleHop(track, out, hopCounts(track, now))
    dropQuestion(track, out)
    Object.assign(track, { day: ctx.today, active: null, pins: {}, noAsk: {}, paused: null, arrival: null, lastPlace: null })
  }

  if (track.active && !isLive(ctx, track.active)) endActive(track, out, now)
  if (track.question && !isLive(ctx, track.question.taskId)) dropQuestion(track, out)

  // The timer replaces the whole automatic path while it exists: no hops, questions or arrivals.
  if (clock) {
    // A timer stops when its task goes, or was done on an earlier day; one whose task marked itself
    // done today keeps running, as its sites keep counting.
    if (!isLive(ctx, clock.taskId)) clock = null
    else {
      if (clock.runningSince) clock.runningSince = now
      clock.lastSeen = now
    }
  } else react(track, obs, ctx, out)

  track.seen = obs
  track.at = now
  return { track, timer: clock, spans: out.spans, sites: out.sites }
}

// An answer from the island. One to a question that is no longer open does nothing.
export function answer(prev, { id, choice }, ctx) {
  if (!prev.question || prev.question.id !== id) return { track: prev, spans: [], helper: null }
  const track = structuredClone(prev)
  const out = { spans: [], sites: [] }
  const q = track.question
  let helper = null
  if (q.kind === 'helper') {
    if (choice === 'yes') {
      settleHop(track, out, true)
      helper = { taskId: q.taskId, domain: q.host }
    } else {
      settleHop(track, out, false)
      track.active = null
      track.noAsk = { ...track.noAsk, [q.taskId]: [...(track.noAsk[q.taskId] ?? []), q.host] }
    }
  } else if (q.kind === 'away') {
    if (choice === 'count') for (const [a, b] of q.held ?? [[q.from, q.to]]) push(out, a, b, 'm', q.taskId)
    else for (const [a, b] of q.held ?? []) push(out, a, b, 'n')
  } else if (q.kind === 'watch') {
    const counted = choice === 'yes'
    for (const [a, b] of q.held) push(out, a, b, counted ? 'f' : 'n', counted ? q.taskId : undefined)
    if (counted) track.heard = ctx.now
  }
  track.question = null
  return { track, spans: out.spans, helper }
}

// Switch: this task gets the time on `host` for the rest of the day.
export function pin(prev, host, taskId, ctx) {
  const track = structuredClone(prev)
  track.pins = { ...track.pins, [host]: taskId }
  if (track.seen?.page && hostOf(track.seen.page.url) === host) track.active = taskId
  return { track }
}

// Seconds held in a stay in progress for `taskId`, shown in the island's number before they're written.
export function heldSeconds(track, taskId) {
  if (!track?.hop || track.hop.taskId !== taskId) return 0
  return track.hop.held.reduce((n, [a, b]) => n + (b - a) / 1000, 0)
}

// Pause on the island: counting stops at once, a stay in progress settles, and the away question is off.
export function pause(prev, timer, ctx) {
  const track = structuredClone(prev)
  const out = { spans: [], sites: [] }
  settleHop(track, out, hopCounts(track, ctx.now))
  dropQuestion(track, out)
  track.paused = { at: ctx.now, quiet: false }
  track.lastPlace = null
  return { track, spans: out.spans }
}

// Clicking the paused island: counting comes back at once.
export function resume(prev, timer, ctx) {
  const track = structuredClone(prev)
  track.paused = null
  track.lastActive = ctx.now
  return { track }
}

// Starts the timer on a task (or resumes it, for the task it's already on). Automatic counting stops
// while it runs: a stay in progress settles and the active task ends.
export function timerStart(prev, timer, taskId, ctx) {
  const { now } = ctx
  if (timer?.taskId === taskId) {
    return { track: prev, timer: timer.runningSince ? timer : { ...timer, runningSince: now, lastSeen: now }, spans: [] }
  }
  const track = structuredClone(prev)
  const out = { spans: [], sites: [] }
  if (timer?.runningSince) push(out, timer.runningSince, now, 'm', timer.taskId) // another timer's unwritten stretch
  settleHop(track, out, hopCounts(track, now))
  dropQuestion(track, out)
  track.active = null
  return { track, timer: { taskId, startedAt: now, accMs: 0, runningSince: now, lastSeen: now }, spans: out.spans }
}
