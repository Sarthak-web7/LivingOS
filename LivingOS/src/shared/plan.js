// The day plan: tasks with a start time become blocks on the day, as events do in a calendar.
// Times are minutes after midnight. Imports nothing from tasks.js (tasks.js imports this).
import { dayKey, hmToMin, parseKey } from './dates.js'
import { estimate } from './format.js'

export const SNAP = 15
export const DEFAULT_BLOCK = 60
export const DAY_MIN = 24 * 60

export function snap(min) {
  return Math.min(Math.max(Math.round(min / SNAP) * SNAP, 0), DAY_MIN)
}

// 615 -> '10:15'; 1440 -> '24:00'
export function minLabel(min) {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// What a block says about its time, since the hours beside it already say when: its length ('1h 30m'),
// or, while it runs (`liveAt` inside it), what's left ('25m left', never '0m').
export function blockLength(start, end, liveAt) {
  if (liveAt >= start && liveAt < end) return `${estimate(Math.max(1, Math.ceil(end - liveAt)))} left`
  return estimate(end - start)
}

// How much of a block is behind `nowMin`, from 0 to 1.
export function elapsed(start, end, nowMin) {
  return Math.min(Math.max((nowMin - start) / (end - start), 0), 1)
}

// Which of `n` equal columns across `width` pixels holds the point `x` (clamped to the ends).
export function columnAt(x, width, n) {
  if (n <= 1 || width <= 0) return 0
  return Math.min(Math.max(Math.floor(x / (width / n)), 0), n - 1)
}

// { start, end } in minutes, or null for a task with no time. Blocks stop at midnight.
export function blockOf(task) {
  if (!task?.start) return null
  const start = hmToMin(task.start)
  return { start, end: Math.min(start + (task.estimate || DEFAULT_BLOCK), DAY_MIN) }
}

// A task with a day and no time is untimed: do it whenever. It's on your list from that day on, each day
// until it's done (tasks.js todayTasks), with no reminders, and it's never missed.
export const isUntimed = (task) => Boolean(task?.day) && !task.start

// The day a task counts for in a day's numbers: the one it was planned on; for an untimed one the day it
// was done, so leaving it open never counts against a day.
export function countsOn(task) {
  if (!isUntimed(task)) return task.day ?? null
  if (!task.done) return null
  return task.doneAt ? dayKey(task.doneAt) : task.day
}

// A task made without a time, unless it's meant to be untimed, goes to the first quarter hour from `from` (minutes)
// on `day` where a block `length` minutes long overlaps none of that day's blocks; when nothing fits
// before midnight, to `from` itself, beside the others.
export function firstFree(tasks, day, from, length) {
  const taken = tasks.filter((t) => t.day === day).map(blockOf).filter(Boolean)
  const first = Math.min(Math.ceil(from / SNAP) * SNAP, DAY_MIN - SNAP)
  for (let s = first; s + length <= DAY_MIN; s += SNAP) {
    if (!taken.some((b) => s < b.end && b.start < s + length)) return s
  }
  return first
}

// Where a task made without a time goes: the first free stretch of its length (an hour without an
// estimate), from now on today, from the start of your day on other days, and never before it.
export function suggestStart(tasks, day, estimate, { today, nowMin, dayStart = '08:00' }) {
  const startOfDay = hmToMin(dayStart)
  const from = day === today ? Math.max(nowMin, startOfDay) : startOfDay
  return firstFree(tasks, day, from, estimate || DEFAULT_BLOCK)
}

// The blocks on `day`, each with its column among the blocks it overlaps.
export function layoutBlocks(tasks, day) {
  return layoutDay(tasks, [], day).blocks
}

// Your blocks and the busy time from Google Calendar on `day`, sharing the width where they overlap.
// `busy` holds items from gcal.js busyItems(); all-day ones aren't on the grid.
export function layoutDay(tasks, busy, day) {
  const blocks = tasks.filter((t) => t.day === day && t.start).map((task) => ({ task, ...blockOf(task), col: 0, cols: 1 }))
  const others = busy.filter((b) => b.day === day && !b.allDay).map((b) => ({ busy: b, start: b.start, end: b.end, col: 0, cols: 1 }))
  placeSideBySide([...blocks, ...others])
  const order = (a, b) => a.start - b.start || b.end - a.end
  return { blocks: blocks.sort(order), busy: others.sort(order) }
}

// Gives each item ({ start, end }) its column among the items it overlaps: `col` of `cols`.
function placeSideBySide(items) {
  const blocks = [...items].sort((a, b) => a.start - b.start || b.end - a.end)

  let cluster = []
  let clusterEnd = -1
  const close = () => {
    const ends = []
    for (const b of cluster) {
      let col = ends.findIndex((end) => end <= b.start)
      if (col < 0) col = ends.length
      ends[col] = b.end
      b.col = col
    }
    for (const b of cluster) b.cols = ends.length
    cluster = []
  }
  for (const b of blocks) {
    if (cluster.length && b.start >= clusterEnd) close()
    cluster.push(b)
    clusterEnd = cluster.length === 1 ? b.end : Math.max(clusterEnd, b.end)
  }
  close()
  return blocks
}

// "I'll do it later, leave it there" (told to the overlay's chat): the task's `later` holds the block it was
// said about, so moving the block to another time or day takes it back. Such a block isn't missed or
// reminded about; it says Later.
export const laterMark = (task) => `${task.day} ${task.start}`

export function saidLater(task) {
  return Boolean(task?.later) && !task.done && task.later === laterMark(task)
}

// How long a task is planned for, in seconds: its estimate, else a block's default hour, else 0.
export function plannedSeconds(task) {
  if (task?.estimate) return task.estimate * 60
  return task?.start ? DEFAULT_BLOCK * 60 : 0
}

// Whether the tick to mark a task done (or not done) shows: once its block is over, since done is
// for after the time you meant to work. A task with no time or no day has it all day. (A task whose
// time is in with the timer, timeIn below, has it straight away: the schedule adds that.)
export function canMarkDone(task, today, nowMin) {
  const block = blockOf(task)
  if (!block || !task.day) return true
  if (task.day !== today) return task.day < today
  return nowMin >= block.end
}

// Today's seconds a task got from its own sites: all it got, less the part added by you (the timer,
// and time counted after the away question). `day` is a day record; one saved before `byYou` has none.
export function siteSeconds(day, id) {
  return Math.max(0, (day?.tasks?.[id] ?? 0) - (day?.byYou?.[id] ?? 0))
}

const planned = (t) => !t.done && plannedSeconds(t) > 0

// The open tasks whose planned time is all in from their own sites, whenever in the day that happens:
// they mark themselves done.
export function planReached(tasks, day) {
  return tasks.filter((t) => planned(t) && siteSeconds(day, t.id) >= plannedSeconds(t)).map((t) => t.id)
}

// Whether a task's planned time is in only with time added by you, mostly the timer. Nothing can tell
// a book was finished, so such a task isn't marked: its tick works straight away, both ways.
export function filledByYou(task, day) {
  const p = plannedSeconds(task)
  return p > 0 && (day?.tasks?.[task.id] ?? 0) >= p && siteSeconds(day, task.id) < p
}

// The open tasks filled by you: they ask "Done?" once.
export function timeIn(tasks, day) {
  return tasks.filter((t) => planned(t) && filledByYou(t, day)).map((t) => t.id)
}

// Whether a task was done before its block was over: worked ahead of the plan.
export function doneEarly(task) {
  const block = blockOf(task)
  if (!task?.done || !task.doneAt || !block || !task.day) return false
  const end = parseKey(task.day)
  end.setMinutes(block.end)
  return task.doneAt < end.getTime()
}

// "Done?" for the tasks in `due` (timeIn's), asked once a day each, one at a time. The state is
// { day, open: { taskId, at } | null, asked: [taskId] }; an open question closes when its task is done
// or gone. Returns `prev` itself when nothing changed.
export function nextAsk(prev, tasks, due, today, now) {
  let s = prev?.day === today ? prev : { day: today, open: null, asked: [] }
  if (s.open && !tasks.some((t) => t.id === s.open.taskId && !t.done)) s = { ...s, open: null }
  if (!s.open) {
    const id = due.find((d) => !s.asked.includes(d))
    if (id) s = { ...s, open: { taskId: id, at: now }, asked: [...s.asked, id] }
  }
  return s
}
