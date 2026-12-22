// Locked blocks. A task with `locked` shuts every gated site during its block today, and once that
// block has started it can't be moved, shortened, unlocked or deleted until it ends. Marking it done
// stays allowed and doesn't lift the lock. One check for every place a task can change: the dialog,
// the Plan page, move-to-tomorrow and Google sync. Days are day keys, times minutes since midnight.
import { blockOf, minLabel } from './plan.js'

export function lockHolds(task, today, nowMin) {
  if (!task?.locked || task.day !== today) return false
  const b = blockOf(task)
  return Boolean(b) && b.start <= nowMin && nowMin < b.end
}

// The task whose lock holds now, done or not.
export function lockedNow(tasks, today, nowMin) {
  return tasks.find((t) => lockHolds(t, today, nowMin)) ?? null
}

const changes = (task, patch, key) => key in patch && patch[key] !== task[key]

// null when `patch` may apply to `task`, else why not and until when (the block's end, in minutes).
// Making a running locked block longer is allowed: it only makes it stricter.
export function lockRefusal(task, patch, today, nowMin) {
  if (!lockHolds(task, today, nowMin)) return null
  const shorter = 'estimate' in patch && blockOf({ ...task, estimate: patch.estimate }).end < blockOf(task).end
  const refused = changes(task, patch, 'day') || changes(task, patch, 'start') || shorter || ('locked' in patch && !patch.locked)
  return refused ? { reason: 'locked', until: blockOf(task).end } : null
}

// The earliest start after `nowMin` of a locked block today, or null.
export function nextLockStartMin(tasks, today, nowMin) {
  const starts = tasks
    .filter((t) => t.locked && t.day === today)
    .map((t) => blockOf(t)?.start)
    .filter((s) => s != null && s > nowMin)
  return starts.length ? Math.min(...starts) : null
}

// The domains whose passes a lock ends: those live before the lock was first seen (`seenAt`, ms),
// except a task pass for the locked task itself.
export function passesToEnd(passes, lock, seenAt) {
  return Object.entries(passes ?? {})
    .filter(([, p]) => p.start < seenAt && !(p.method === 'task' && p.taskId === lock.id))
    .map(([domain]) => domain)
}

// What the dialog and the Plan page say when a change is refused.
export function lockText(refusal) {
  return `Locked until ${minLabel(refusal.until)}. You can change it after.`
}
