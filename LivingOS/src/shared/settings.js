// Settings, with one rule that makes them binding:
// changes that make the gate stricter apply now; changes that loosen it wait until tomorrow.
import { addDays, dayKey } from './dates.js'

export const BOSS_LEVELS = ['standard', 'hard', 'brutal']
export const GOAL_MAX = 60 // characters of the goal and of what to do instead: one line on the countdown before a fight

export const DEFAULT_SETTINGS = {
  setupDone: false,
  dayStart: '08:00',
  dayEnd: '22:00',
  budgetMin: 60, // the daily limit: listed sites open freely for this many minutes, then the gate is on
  sites: ['youtube.com', 'instagram.com'],
  passLengths: [5, 10, 15, 30],
  breakMin: 10, // the longest break a win gives; one of passLengths
  attempts: 3,
  bossLevel: 'standard',
  island: true, // the island in the corner of web pages and its questions
  remindBlocks: true, // a heads-up 5 min before a block, and 10 min into one that started without you
  driftMin: 45, // "What happened?" after this long off your tasks; 0 = off
  remindReview: true, // the evening review, 30 min before the day ends
  remindNotices: true, // limit warnings, and deadline notices in the list
  systemNotify: true, // Windows notifications when Chrome isn't in front
  goal: '', // the one thing you're working toward: on the countdown before a fight, and in the morning plan (goal.js)
  goalDue: null, // its date, a day key
  instead: '', // "Instead of scrolling, I'll…": on the countdown before a fight
  baselineMin: null, // your guess, from setup, of a day on the listed sites before LivingOS: the Time page compares
}

const PASS_OPTIONS = [5, 10, 15, 20, 30, 45, 60]
export { PASS_OPTIONS }

function withDefaults(s) {
  return { ...DEFAULT_SETTINGS, ...(s || {}) }
}

// Reads the settings in force today. A pending loosening whose day has come is applied here.
export async function getSettings() {
  const { settings, pending } = await chrome.storage.local.get(['settings', 'pending'])
  if (pending && pending.from <= dayKey()) {
    const next = withDefaults(pending.settings)
    await chrome.storage.local.set({ settings: next, pending: null })
    return next
  }
  return withDefaults(settings)
}

const level = (s) => BOSS_LEVELS.indexOf(s.bossLevel)

// What would change if `next` replaced `cur`, split into what may apply now.
export function splitChange(cur, next) {
  const removedSites = cur.sites.filter((d) => !next.sites.includes(d))
  const addedLengths = next.passLengths.filter((m) => !cur.passLengths.includes(m))
  const keptLengths = cur.passLengths.filter((m) => next.passLengths.includes(m))

  const now = {
    ...next,
    sites: [...next.sites, ...removedSites],
    budgetMin: Math.min(cur.budgetMin, next.budgetMin),
    passLengths: keptLengths.length ? keptLengths : cur.passLengths,
    breakMin: Math.min(cur.breakMin, next.breakMin),
    attempts: Math.min(cur.attempts, next.attempts),
    bossLevel: BOSS_LEVELS[Math.max(level(cur), level(next))],
  }

  const loosened = []
  if (removedSites.length) loosened.push(`${removedSites.join(', ')} off the list`)
  if (next.budgetMin > cur.budgetMin) loosened.push(`limit ${next.budgetMin} min`)
  if (addedLengths.length) loosened.push(`${addedLengths.join(', ')} min passes`)
  if (next.breakMin > cur.breakMin) loosened.push(`break ${next.breakMin} min`)
  if (next.attempts > cur.attempts) loosened.push(`${next.attempts} attempts`)
  if (level(next) < level(cur)) loosened.push(`${next.bossLevel} bosses`)

  return { now, loosened }
}

// 'From tomorrow: instagram.com off the list, limit 90 min' while a loosening waits, otherwise ''.
export function fromTomorrowText(settings, pending) {
  if (!pending) return ''
  return `From tomorrow: ${splitChange(settings, pending.settings).loosened.join(', ')}`
}

// Saves `next`. Returns the list of loosening changes that were deferred to tomorrow.
export async function saveSettings(next) {
  const cur = await getSettings()
  next = withDefaults(next)
  if (!cur.setupDone) {
    await chrome.storage.local.set({ settings: next, pending: null })
    return []
  }
  const { now, loosened } = splitChange(cur, next)
  await chrome.storage.local.set({
    settings: now,
    pending: loosened.length ? { from: addDays(dayKey(), 1), settings: next } : null,
  })
  return loosened
}

// Changes a few settings on top of what's already decided, so a loosening that waits for tomorrow stays. `change`
// turns the settings into the fields to set.
export async function changeSettings(change) {
  const cur = await getSettings()
  const { pending } = await chrome.storage.local.get('pending')
  const base = pending?.settings ?? cur
  return saveSettings({ ...base, ...change(base) })
}
