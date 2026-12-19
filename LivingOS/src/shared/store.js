// Storage keys and small helpers shared by every surface.
import { dayKey } from './dates.js'

export const dayStoreKey = (key = dayKey()) => `day:${key}`

export function emptyDay() {
  return {
    sites: {}, // host -> seconds
    segs: [], // [startSec, endSec, kind] with kind 'f' focus, 'd' distracted, 'n' other browsing
    tasks: {}, // taskId -> focused seconds
    gate: { visits: 0, back: 0, passes: 0, fights: 0, wins: 0, losses: 0, emergencies: 0 },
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

export function focusedSeconds(day) {
  return day.segs.reduce((sum, [a, b, k]) => (k === 'f' ? sum + (b - a) : sum), 0)
}

// Seconds of the focus session so far, including the stretch that is running now.
export function focusElapsed(focus, now = Date.now()) {
  if (!focus) return 0
  const running = focus.runningSince ? now - focus.runningSince : 0
  return Math.floor((focus.accMs + running) / 1000)
}

// Ask the background worker to do something. Resolves with its reply.
export function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload })
}
