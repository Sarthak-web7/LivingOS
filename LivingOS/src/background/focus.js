// Focus sessions on a task. `focus` in storage:
//   { taskId, startedAt, accMs, runningSince (ms or null), lastSeen }
// accMs is time already written to the day; runningSince is the stretch in progress.
import { addSegment, updateDay } from './day.js'

async function getFocus() {
  const { focus } = await chrome.storage.local.get('focus')
  return focus ?? null
}

// Writes the running stretch up to `until` into the day and the task's total.
async function flush(focus, until) {
  if (!focus?.runningSince || until <= focus.runningSince) return focus
  const ms = until - focus.runningSince
  await updateDay((day) => {
    const seconds = addSegment(day, focus.runningSince, until, 'f')
    day.tasks[focus.taskId] = (day.tasks[focus.taskId] ?? 0) + seconds
  })
  const { taskTime = {} } = await chrome.storage.local.get('taskTime')
  taskTime[focus.taskId] = (taskTime[focus.taskId] ?? 0) + Math.round(ms / 1000)
  await chrome.storage.local.set({ taskTime })
  return { ...focus, accMs: focus.accMs + ms, runningSince: until }
}

export async function start(taskId) {
  const now = Date.now()
  const current = await getFocus()
  if (current?.taskId === taskId) {
    if (!current.runningSince) await chrome.storage.local.set({ focus: { ...current, runningSince: now, lastSeen: now } })
    return
  }
  if (current) await flush(current, now)
  await chrome.storage.local.set({ focus: { taskId, startedAt: now, accMs: 0, runningSince: now, lastSeen: now } })
}

export async function pause() {
  const now = Date.now()
  const focus = await flush(await getFocus(), now)
  if (focus) await chrome.storage.local.set({ focus: { ...focus, runningSince: null, lastSeen: now } })
}

export async function resume() {
  const now = Date.now()
  const focus = await getFocus()
  if (focus && !focus.runningSince) await chrome.storage.local.set({ focus: { ...focus, runningSince: now, lastSeen: now } })
}

export async function end() {
  const focus = await getFocus()
  if (focus) await flush(focus, Date.now())
  await chrome.storage.local.set({ focus: null })
}

// Runs at every checkpoint. If the worker hasn't seen the session for a while
// (the computer slept, Chrome was closed), it counts only up to the last sighting and pauses.
export async function checkpoint() {
  const now = Date.now()
  let focus = await getFocus()
  if (!focus?.runningSince) return
  const away = now - (focus.lastSeen ?? now) > 3 * 60_000
  focus = await flush(focus, away ? focus.lastSeen + 30_000 : now)
  await chrome.storage.local.set({
    focus: { ...focus, runningSince: away ? null : now, lastSeen: now },
  })
}
