// The day's two rituals: plan the day in the morning, cross out a day per deadline in the evening.
// `ritual` in storage (written by pages): { planned, planSeen, tallySeen }, each a day key.
import { hmToMin } from './dates.js'
import { tallySlots } from './tally.js'
import { deadlineTasks } from './tasks.js'

const TALLY_LEAD_MIN = 120

// Minutes after midnight when the evening tally opens: two hours before the day ends, never before it starts.
export function tallyOpensAt(settings) {
  return Math.max(hmToMin(settings.dayEnd) - TALLY_LEAD_MIN, hmToMin(settings.dayStart))
}

export function minuteOf(now) {
  const d = new Date(now)
  return d.getHours() * 60 + d.getMinutes()
}

export function tallyOpen(settings, now = Date.now()) {
  return minuteOf(now) >= tallyOpensAt(settings)
}

// Deadlines whose mark for today is still to be made.
export function toCross(tasks, today) {
  return deadlineTasks(tasks).filter((t) => tallySlots(t, today).includes('today'))
}

// Which ritual should ask for you right now.
export function ritualDue({ ritual, settings, tasks, now, today }) {
  if (!settings.setupDone) return { plan: false, tally: false }
  const r = ritual ?? {}
  const min = minuteOf(now)
  const opens = tallyOpensAt(settings)
  return {
    plan: min >= hmToMin(settings.dayStart) && min < opens && r.planned !== today && r.planSeen !== today,
    tally: min >= opens && r.tallySeen !== today && toCross(tasks, today).length > 0,
  }
}

export async function saveRitual(patch) {
  const { ritual } = await chrome.storage.local.get('ritual')
  await chrome.storage.local.set({ ritual: { ...(ritual ?? {}), ...patch } })
}
