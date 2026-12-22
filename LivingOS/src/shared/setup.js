// Setup's rules, apart from the screens (src/newtab/Setup.jsx, src/newtab/setup/).
//
// Storage: local setupDraft { step, s, touched }, kept through the first run only, so a closed tab (or a
// second one) carries on where it was. `s` is the settings so far; `touched` marks what you set yourself,
// which a suggestion never overwrites.
import { addDays, dayKey, hmToMin } from './dates.js'
import { minLabel, suggestStart } from './plan.js'
import { reviewOpensAt } from './review.js'
import { minuteOf, tallyOpensAt } from './ritual.js'
import { parseQuickAdd } from './tasks.js'

export const STEPS = ['name', 'look', 'goal', 'sites', 'limit', 'past', 'day', 'today', 'reach', 'ready']

// "A day on them now, roughly", in minutes. The last one reads '5h+'.
export const NOW_CHOICES = [60, 120, 180, 240, 300]

export const INSTEAD_IDEAS = ['Drink some water', 'Stand up and stretch', 'Go outside for a minute', 'Do two minutes of work']

const MIN_DAY = 60 // minutes a day has to hold, and what's left of today that's still worth planning

// A limit you can keep: half of now, to the quarter hour, between 30 minutes and 2 hours.
export function suggestedLimit(nowMin) {
  return Math.min(120, Math.max(30, Math.round(nowMin / 2 / 15) * 15))
}

// Minutes a week the limit gives back, if your guess is right.
export function backPerWeek(nowMin, limitMin) {
  return nowMin ? Math.max(0, nowMin - limitMin) * 7 : 0
}

// What's wrong with the day's hours, or ''.
export function dayProblem({ dayStart, dayEnd }) {
  if (!dayStart || !dayEnd) return 'Set a time for both.'
  const length = hmToMin(dayEnd) - hmToMin(dayStart)
  if (length <= 0) return 'The day has to end after it starts, by midnight. 23:59 is the latest.'
  return length < MIN_DAY ? 'Leave at least an hour between them.' : ''
}

// The day setup plans: today, or tomorrow once less than an hour of today is left.
export function planDay({ now, dayEnd }) {
  const today = dayKey(now)
  return hmToMin(dayEnd) - minuteOf(now) < MIN_DAY ? addDays(today, 1) : today
}

// What LivingOS does across a day with these settings, in order. `at` is its time; one without is
// tied to your blocks instead.
export function dayMoments(s) {
  return [
    { key: 'plan', at: s.dayStart, title: 'Plan your day', note: 'What needs doing, and when' },
    s.remindBlocks && { key: 'block', title: '5 minutes before a block', note: 'A heads-up, so it doesn’t slip by' },
    s.driftMin > 0 && { key: 'drift', title: `${s.driftMin} minutes off your tasks`, note: 'It asks what happened' },
    { key: 'tally', at: minLabel(tallyOpensAt(s)), title: 'Cross out a day', note: 'One mark for each deadline' },
    s.remindReview && { key: 'review', at: minLabel(reviewOpensAt(s)), title: 'Look back', note: 'Done, or moved to tomorrow' },
    { key: 'end', at: s.dayEnd, title: 'Day’s over', note: '' },
  ].filter(Boolean)
}

const same = (a, b) => a.trim().toLowerCase() === (b ?? '').trim().toLowerCase()

// The task a typed line makes ('Essay, 3pm, 45m'), or null when there's nothing to do in it. Without a
// time it takes the first free slot of `day`. `site` is where it's done. A task named after your goal is
// your top priority and carries its date.
export function taskFrom(line, { tasks, day, now, dayStart, gated, site = null, goal = '', goalDue = null }) {
  const today = dayKey(now)
  const { fields } = parseQuickAdd(line, today, { gated })
  if (!fields.title) return null
  const on = fields.day ?? day
  const task = { ...fields, day: on, start: fields.start ?? minLabel(suggestStart(tasks, on, fields.estimate, { today, nowMin: minuteOf(now), dayStart })) }
  if (site) task.sites = [site]
  if (goal.trim() && same(fields.title, goal)) {
    task.priority ??= 1
    if (goalDue && goalDue >= today) task.due ??= goalDue
  }
  return task
}

// The draft as setup uses it: what's saved, over the settings in force. Anything unreadable starts over.
export function readDraft(raw, settings) {
  const ok = raw && typeof raw === 'object'
  return {
    step: ok && STEPS.includes(raw.step) ? raw.step : STEPS[0],
    s: { ...settings, ...(ok && raw.s && typeof raw.s === 'object' ? raw.s : {}) },
    touched: ok && raw.touched && typeof raw.touched === 'object' ? raw.touched : {},
  }
}
