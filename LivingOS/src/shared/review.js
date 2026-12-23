// The evening review: 30 minutes before the day ends, the tasks planned today that are still open,
// each settled with Done or Tomorrow, and what the day held. Pure; the background and the pages share it.
import { addDays, hmToMin, minToHm } from './dates.js'
import { DEFAULT_BLOCK, blockOf, countsOn, firstFree, suggestStart } from './plan.js'
import { minuteOf } from './ritual.js'
import { distractedSeconds, productiveSeconds } from './store.js'
import { todayTasks } from './tasks.js'

export const REVIEW_LEAD_MIN = 30

// Minutes after midnight when the review opens. A day that ends after midnight ends at 24:00 here.
export function reviewOpensAt(settings) {
  const start = hmToMin(settings.dayStart)
  let end = hmToMin(settings.dayEnd)
  if (end <= start) end = 1440
  return Math.max(end - REVIEW_LEAD_MIN, start)
}

export function reviewOpen(settings, now) {
  return minuteOf(now) >= reviewOpensAt(settings)
}

// The tasks the review asks about: planned today and not done (one that marked itself done isn't asked about).
// Not untimed ones: they stay on the list by themselves.
export function reviewTasks(tasks, today) {
  return todayTasks(tasks, today).filter((t) => !t.done && t.start && t.day === today)
}

// A repeated task's session has no Tomorrow: its next session is already planned.
export function canTomorrow(task) {
  return !task.series
}

const overlaps = (tasks, day, s, length) =>
  tasks.filter((t) => t.day === day).map(blockOf).filter(Boolean).some((b) => s < b.end && b.start < s + length)

// Where Tomorrow puts a task: the same time if that's free tomorrow, else the first free stretch after
// it, else the first free one from the start of the day.
export function tomorrowSlot(task, tasks, today, settings) {
  const day = addDays(today, 1)
  const others = tasks.filter((t) => t.id !== task.id)
  const length = task.estimate || DEFAULT_BLOCK
  const own = blockOf(task)
  if (own) {
    if (!overlaps(others, day, own.start, own.end - own.start)) return { day, start: task.start }
    const after = firstFree(others, day, own.start, length)
    if (!overlaps(others, day, after, length)) return { day, start: minToHm(after) }
  }
  return { day, start: minToHm(suggestStart(others, day, task.estimate, { today, nowMin: 0, dayStart: settings.dayStart })) }
}

// What the day held, for the review's numbers and its "What you did".
export function daySummary({ day, tasks, settings, today, items = [] }) {
  const planned = tasks.filter((t) => countsOn(t) === today)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const top = Object.entries(day?.tasks ?? {})
    .filter(([id, sec]) => byId.has(id) && sec > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, seconds]) => ({ id, title: byId.get(id).title, color: byId.get(id).color ?? null, seconds }))
  const off = items
    .filter((i) => i.kind === 'drift' && i.day === today && !i.open && i.answer)
    .map((i) => ({ minutes: i.data?.offMin ?? 0, answer: i.answer }))
  return {
    productiveSec: day ? productiveSeconds(day) : 0,
    distractedSec: day ? distractedSeconds(day) : 0,
    budgetMin: settings.budgetMin,
    done: planned.filter((t) => t.done).length,
    planned: planned.length,
    top,
    off,
  }
}

export const ANSWER_TEXT = {
  break: 'a break',
  'came-up': 'something came up',
  back: 'went back',
  'went-back': 'went back',
  'not-today': 'not today',
  dismiss: '',
  off: '',
}
