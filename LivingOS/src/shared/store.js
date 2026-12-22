// Storage keys and small helpers shared by every surface.
import { dayKey, midnightOf } from './dates.js'

export const dayStoreKey = (key = dayKey()) => `day:${key}`

export function emptyDay() {
  return {
    sites: {}, // host -> seconds
    // [startSec, endSec, kind] with kind 'f' productive (measured), 'm' productive (added by you),
    // 'd' distracted, 'n' other browsing
    segs: [],
    tasks: {}, // taskId -> productive seconds ('f' and 'm')
    byYou: {}, // taskId -> the part of those seconds added by you ('m')
    // The gate. passes counts every pass; breaks (won in a fight), taskPasses and emergencies split it.
    // starts: "Start 2 minutes" presses; worth*: "Worth it?" answers; locked: the locked wall shown;
    // drawn*: bosses drawn; checked, blocked, overrides, askedYou, scrolling: a task pass's video checks.
    gate: {
      visits: 0, back: 0, passes: 0, fights: 0, wins: 0, losses: 0, emergencies: 0,
      breaks: 0, taskPasses: 0, starts: 0, worthYes: 0, worthMeh: 0, worthNo: 0, locked: 0,
      drawnEasy: 0, drawnMedium: 0, drawnHard: 0, checked: 0, blocked: 0, overrides: 0, askedYou: 0, scrolling: 0,
    },
  }
}

export function normalizeDay(day) {
  const base = emptyDay()
  return day ? { ...base, ...day, gate: { ...base.gate, ...(day.gate || {}) } } : base
}

export async function getDay(key = dayKey()) {
  const storeKey = dayStoreKey(key)
  const result = await chrome.storage.local.get(storeKey)
  return normalizeDay(result[storeKey])
}

// Distracted seconds in a day record.
export function distractedSeconds(day) {
  return day.segs.reduce((sum, [a, b, k]) => (k === 'd' ? sum + (b - a) : sum), 0)
}

const sumKinds = (day, kinds) => day.segs.reduce((sum, [a, b, k]) => (kinds.includes(k) ? sum + (b - a) : sum), 0)

// Productive seconds: measured on task sites plus added by you.
export function productiveSeconds(day) {
  return sumKinds(day, ['f', 'm'])
}

// The part of the productive seconds added by you (the away question, the timer).
export function byYouSeconds(day) {
  return sumKinds(day, ['m'])
}

// Seconds on the timer so far, including the stretch that is running now.
export function timerElapsed(timer, now = Date.now()) {
  if (!timer) return 0
  const running = timer.runningSince ? now - timer.runningSince : 0
  return Math.floor((timer.accMs + running) / 1000)
}

// Today's record with the timer's running stretch, which the worker hasn't written yet, added as
// time added by you. Returns a copy.
export function liveDay(day, timer, now = Date.now()) {
  const copy = { ...day, segs: day.segs.map((s) => [...s]), tasks: { ...day.tasks }, byYou: { ...(day.byYou ?? {}) } }
  if (!timer?.runningSince) return copy
  const from = Math.max(timer.runningSince, midnightOf(now))
  const start = Math.round((from - midnightOf(now)) / 1000)
  const seconds = Math.min(Math.round((now - from) / 1000), 86400 - start)
  if (seconds < 1) return copy
  copy.segs.push([start, start + seconds, 'm'])
  copy.tasks[timer.taskId] = (copy.tasks[timer.taskId] ?? 0) + seconds
  copy.byYou[timer.taskId] = (copy.byYou[timer.taskId] ?? 0) + seconds
  return copy
}

// A task's seconds today, all of them stacked: earlier timer sessions, its sites, time you counted, and
// the timer's running stretch the worker hasn't written yet. What the timer's clock shows, so a new
// timer on a task picks up where the last one left off.
export function taskToday(day, timer, id, now = Date.now()) {
  return liveDay(day, timer, now).tasks[id] ?? 0
}

// Ask the background worker to do something. Resolves with its reply.
export function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload })
}
