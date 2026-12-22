// The gate's rules, apart from the page that shows them (src/gate/) and the worker that applies them
// (src/background/gate.js). Listed sites open freely until the day's limit is used; from then on (and
// during a locked block, limit or not) a listed site shows a card about your current task; "I still want in"
// leads to a 10-second pause and "What for?"; a task opens a task pass, a break leads to a lucky draw
// of one of three bosses and a fight. Later breaks in a day cost more thought, not more sitting.
import { daysUntil, parseKey } from './dates.js'
import { duration } from './format.js'
import { blockOf } from './plan.js'
import { todayTasks } from './tasks.js'

export const PAUSE_SEC = 10

// The pause's clock. Call it on every tick with the time and whether the tab is visible; it returns
// the seconds paused so far (up to PAUSE_SEC). Only visible time counts, and at most a quarter second
// per tick, so a gap (a hidden tab's slowed timers, a sleep) never counts.
export function pauseClock(start) {
  let last = start
  let elapsed = 0
  return (now, visible) => {
    const step = Math.min(0.25, Math.max(0, now - last) / 1000)
    last = now
    if (visible) elapsed = Math.min(PAUSE_SEC, elapsed + step)
    return elapsed
  }
}
export const BOSS_KEYS = ['easy', 'medium', 'hard']
// Percent chances of easy, medium and hard, by break of the day (1st, 2nd, 3rd on).
export const ODDS = [
  [60, 30, 10],
  [35, 45, 20],
  [15, 45, 40],
]
export const BRUTAL_ODDS = [0, 40, 60]

const TASK_PASS_MIN = 15
const TASK_PASS_MAX = 60
const EMERGENCY_MIN = 5
const NEXT_BLOCK_WITHIN = 180
const MAX_LINES = 3

// Fights per visit are counted in session storage, { used, at } per site. A visit lasts until
// 20 minutes without a fight, so reloading the gate doesn't hand out fresh tries.
export const VISIT_MS = 20 * 60_000

// A site's tries this visit, from session storage's { [domain]: { used, at } }; none spent yet is
// { used: 0, at: 0 }, never null (the page reads null as "still loading").
export function triesOf(attempts, domain) {
  return attempts?.[domain] ?? { used: 0, at: 0 }
}

export function triesUsed(entry, now) {
  return entry && now - entry.at < VISIT_MS ? entry.used : 0
}

// When spent tries come back: 20 minutes after the last fight.
export function triesBackAt(entry) {
  return entry.at + VISIT_MS
}

// The draw's reveal: a highlight steps across the three shapes (easy, medium, hard) twice, then on
// to the drawn one, each step a little slower. { index, ms }: which shape, and the wait before it.
export function revealSteps(drawn) {
  const n = 6 + BOSS_KEYS.indexOf(drawn) + 1
  return Array.from({ length: n }, (_, i) => ({ index: i % 3, ms: Math.round(80 + 300 * (i / (n - 1)) ** 2) }))
}

// Which break of the day this would be: passes won in a fight today, plus one.
export function breakNo(day) {
  return (day?.gate?.breaks ?? 0) + 1
}

// The odds of each boss. Level 'hard' reads one row further down, 'brutal' its own row.
// The pass length never enters here.
export function oddsFor(breakNo, level) {
  let row = ODDS[Math.min(Math.max(breakNo, 1), ODDS.length) - 1]
  if (level === 'hard') row = ODDS[Math.min(ODDS.indexOf(row) + 1, ODDS.length - 1)]
  if (level === 'brutal') row = BRUTAL_ODDS
  const [easy, medium, hard] = row
  return { easy, medium, hard }
}

// The boss drawn for `r` in [0, 1).
export function drawBoss(odds, r) {
  if (r < odds.easy / 100) return 'easy'
  if (r < (odds.easy + odds.medium) / 100) return 'medium'
  return 'hard'
}

// The break lengths on offer: up to `breakMin`, and from the third break only 5 and 10. Never empty.
export function breakLengths(passLengths, breakMin, breakNo) {
  let list = passLengths.filter((m) => m <= breakMin)
  if (breakNo >= 3) list = list.filter((m) => m === 5 || m === 10)
  return list.length ? list : [Math.min(...passLengths)]
}

export function defaultLength(lengths, breakMin) {
  return lengths.includes(breakMin) ? breakMin : Math.max(...lengths)
}

// A task pass lasts until the task's block ends, 15 to 60 minutes; 15 when the block isn't running now.
export function taskPassMinutes(task, today, nowMin) {
  const b = task?.day === today ? blockOf(task) : null
  if (!b || nowMin < b.start || nowMin >= b.end) return TASK_PASS_MIN
  return Math.min(Math.max(b.end - nowMin, TASK_PASS_MIN), TASK_PASS_MAX)
}

// The task chips on YouTube: up to 3 of today's open tasks, the current one first.
export function taskChoices(tasks, current, today) {
  const open = todayTasks(tasks, today).filter((t) => !t.done)
  const first = current && !current.done ? [current] : []
  return [...first, ...open.filter((t) => t.id !== current?.id)].slice(0, MAX_LINES)
}

// Seconds left of the day's limit, never below 0.
export function limitLeftSec(budgetMin, distractedSec) {
  return Math.max(0, budgetMin * 60 - distractedSec)
}

// Whether the listed sites are shut now: during a locked block, or once the day's limit is used.
export function sitesShut({ lock, budgetMin, distractedSec }) {
  return Boolean(lock) || limitLeftSec(budgetMin, distractedSec) <= 0
}

// The pass a way in gives, or why not. A break (method 'boss') ends when the next locked block starts.
// A task pass ignores that; an emergency pass is 5 minutes.
export function passFor({ method, minutes, taskId, now, lockStartMs }) {
  const make = (m, end = now + m * 60_000) => ({ start: now, end, minutes: m, method })
  if (method === 'task') return { ok: true, pass: { ...make(minutes), taskId } }
  if (method === 'emergency') return { ok: true, pass: make(EMERGENCY_MIN) }
  const pass = make(minutes)
  if (lockStartMs != null && lockStartMs < pass.end) {
    if (lockStartMs <= now) return { ok: false, reason: 'locked' }
    return { ok: true, pass: { ...pass, end: lockStartMs, minutes: Math.ceil((lockStartMs - now) / 60_000) } }
  }
  return { ok: true, pass }
}

// 960 -> '4 pm', 990 -> '4:30 pm'
function clock(min) {
  const h = Math.floor(min / 60) % 24
  const m = Math.round(min % 60)
  const h12 = h % 12 || 12
  const half = h < 12 ? 'am' : 'pm'
  return m ? `${h12}:${String(m).padStart(2, '0')} ${half}` : `${h12} ${half}`
}

// 1 -> '1st', 12 -> '12th', 22 -> '22nd'
function ordinal(n) {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')
  return `${n}${suffix}`
}

function deadlineLine(task, today) {
  if (!task?.due) return null
  const d = daysUntil(task.due, today)
  if (d < 0) return `${task.title} is overdue`
  if (d === 0) return `${task.title} is due today`
  if (d === 1) return `${task.title} is due tomorrow`
  if (d < 7) return `${task.title} is due ${parseKey(task.due).toLocaleDateString('en-GB', { weekday: 'long' })}`
  return `${task.title} is due in ${d} days`
}

function nextBlockLine(task, tasks, today, nowMin) {
  const starts = tasks
    .filter((t) => !t.done && t.day === today && t.id !== task?.id)
    .map((t) => blockOf(t)?.start)
    .filter((s) => s != null && s > nowMin && s - nowMin <= NEXT_BLOCK_WITHIN)
  if (!starts.length) return null
  const start = Math.min(...starts)
  const away = start - nowMin
  return `Your ${clock(start)} block starts in ${away < 60 ? `${away} min` : duration(away * 60)}`
}

// The card's lines under the task, at most three. Your goal (goal.js goalText) is always the first when
// there is one. The rest, in order: the next step you typed, the deadline, the next block, your visits
// past the limit, your verdicts. With more than fit, a window moves along them from visit to visit, so
// the same ones don't always show.
export function cardLines({ goal = '', task, nextStep, tasks, today, nowMin, visitNo, usedMin, worthLine }) {
  const lead = goal ? [`Your goal: ${goal}`] : []
  const room = MAX_LINES - lead.length
  const all = [
    nextStep ? `Next: ${nextStep}` : null,
    deadlineLine(task, today),
    nextBlockLine(task, tasks, today, nowMin),
    `${ordinal(visitNo)} visit past your limit, ${duration(usedMin * 60)} used today`,
    worthLine,
  ].filter(Boolean)
  if (all.length <= room) return [...lead, ...all]
  const from = (visitNo - 1) % all.length
  const picked = new Set(Array.from({ length: room }, (_, i) => (from + i) % all.length))
  return [...lead, ...all.filter((_, i) => picked.has(i))]
}

// Next steps typed at the gate, for today only. `store` = { day, byTask: { taskId: text } }.
export function setNextStep(store, today, taskId, text) {
  const byTask = store?.day === today ? store.byTask : {}
  return { day: today, byTask: { ...byTask, [taskId]: text } }
}

export function nextStepFor(store, today, taskId) {
  return (store?.day === today && store.byTask?.[taskId]) || null
}
