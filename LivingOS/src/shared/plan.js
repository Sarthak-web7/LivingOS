// The day plan: tasks with a start time become blocks on the day, as events do in a calendar.
// Times are minutes after midnight. Imports nothing from tasks.js (tasks.js imports this).
import { hmToMin } from './dates.js'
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

// How long a task is planned for, in seconds: its estimate, else a block's default hour, else 0.
export function plannedSeconds(task) {
  if (task?.estimate) return task.estimate * 60
  return task?.start ? DEFAULT_BLOCK * 60 : 0
}

// Whether the tick to mark a task done (or not done) shows: once its block is over, since done is
// for after the time you meant to work. A task with no time or no day has it all day.
export function canMarkDone(task, today, nowMin) {
  const block = blockOf(task)
  if (!block || !task.day) return true
  if (task.day !== today) return task.day < today
  return nowMin >= block.end
}

// The open tasks whose planned time is all in, from `seconds` (today's seconds per task id). They mark
// themselves done.
export function planReached(tasks, seconds) {
  return tasks.filter((t) => !t.done && plannedSeconds(t) > 0 && (seconds[t.id] ?? 0) >= plannedSeconds(t)).map((t) => t.id)
}
