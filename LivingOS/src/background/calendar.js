// Two-way sync with Google Calendar, from the worker. Runs every 5 minutes, when a new tab opens
// (at most once a minute) and a moment after you change a task. The rules are in shared/gcal.js.
//
// Storage: gcal { connected, lastSync, error } · gcalBusy { items } (busy time to draw) ·
// gcalDirty { taskId: ms } (when a task was last edited here, for conflicts) · gcalDeletes [eventId].
import { addDays, dayKey } from '../shared/dates.js'
import { applyLookup, busyItems, diffTasks, isTaskEvent, needsPush, planPull, sigOf, taskToEvent, WINDOW_DAYS, withoutNulls } from '../shared/gcal.js'
import { getTasks } from '../shared/tasks.js'

const API = 'https://www.googleapis.com/calendar/v3'
const EVENTS = `${API}/calendars/primary/events`
export const ALARM = 'gcal'
const EVERY_MIN = 5
const NEW_TAB_GAP = 60_000
const PUSH_DELAY = 1500

// The calendar's own queue: calls to Google can be slow, and must never hold up tracking or the gate.
let tail = Promise.resolve()
function queue(task, label) {
  const result = tail.then(task)
  tail = result.catch((error) => console.error(`[LivingOS] calendar ${label} failed:`, error))
  return result
}

const read = (keys) => chrome.storage.local.get(keys)
async function setState(patch) {
  const { gcal = {} } = await read('gcal')
  await chrome.storage.local.set({ gcal: { ...gcal, ...patch } })
}

class SignedOut extends Error {}
class Gone extends Error {}

async function getToken() {
  try {
    const result = await chrome.identity.getAuthToken({ interactive: false })
    return (typeof result === 'string' ? result : result?.token) ?? null
  } catch {
    return null
  }
}

async function call(token, url, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  })
  if (res.status === 401) throw new SignedOut('Signed out of Google')
  if (res.status === 404 || res.status === 410) throw new Gone()
  if (!res.ok) {
    const err = await res.json().catch(() => null)
    throw new Error(`Google Calendar ${res.status}: ${err?.error?.message ?? res.statusText}`)
  }
  return res.status === 204 ? null : res.json()
}

// A way to call the Calendar API with a fresh token, or null when Chrome has no access to give.
// An expired token is dropped and replaced once.
async function session() {
  let token = await getToken()
  if (!token) return null
  return async function api(url, options) {
    try {
      return await call(token, url, options)
    } catch (error) {
      if (!(error instanceof SignedOut)) throw error
      await chrome.identity.removeCachedAuthToken({ token })
      token = await getToken()
      if (!token) throw error
      return call(token, url, options)
    }
  }
}

const midnightIso = (day) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toISOString()
}

async function listEvents(api, calendarId, from, to) {
  const items = []
  let pageToken = null
  do {
    const q = new URLSearchParams({ timeMin: midnightIso(from), timeMax: midnightIso(to), singleEvents: 'true', maxResults: '250' })
    if (pageToken) q.set('pageToken', pageToken)
    const page = await api(`${API}/calendars/${encodeURIComponent(calendarId)}/events?${q}`)
    items.push(...(page.items ?? []))
    pageToken = page.nextPageToken
  } while (pageToken)
  return items
}

// The calendars you show in Google Calendar, other than the main one.
async function otherCalendars(api) {
  const list = await api(`${API}/users/me/calendarList?maxResults=250`)
  return (list.items ?? []).filter((c) => !c.primary && c.selected && !c.hidden && !c.deleted)
}

async function sendDeletes(api) {
  const { gcalDeletes = [] } = await read('gcalDeletes')
  for (const id of gcalDeletes) {
    try {
      await api(`${EVENTS}/${encodeURIComponent(id)}`, { method: 'DELETE' })
    } catch (error) {
      if (!(error instanceof Gone)) throw error
    }
    const { gcalDeletes: left = [] } = await read('gcalDeletes')
    await chrome.storage.local.set({ gcalDeletes: left.filter((x) => x !== id) })
  }
  return gcalDeletes.length
}

async function pull(api, events, today, to) {
  const { gcalDirty: dirty = {}, gcalDeletes: deleting = [] } = await read(['gcalDirty', 'gcalDeletes'])
  const result = planPull({ tasks: await getTasks(), events, dirty, deleting, from: today, to, now: Date.now() })
  if (result.changed) await chrome.storage.local.set({ tasks: result.tasks })

  // Linked tasks whose event wasn't in the window: deleted in Google, or moved far away.
  for (const id of result.missing) {
    const task = result.tasks.find((t) => t.id === id)
    let event = null
    try {
      event = await api(`${EVENTS}/${encodeURIComponent(task.gcal.id)}`)
    } catch (error) {
      if (!(error instanceof Gone)) throw error
    }
    await chrome.storage.local.set({ tasks: applyLookup(await getTasks(), id, event, dirty, Date.now()) })
  }
}

// Records what Google now holds for a task, if the task is still here.
async function saveLink(taskId, link) {
  const tasks = await getTasks()
  const task = tasks.find((t) => t.id === taskId)
  if (!task) {
    // Deleted here while it was being sent: take the new event back out.
    if (link) {
      const { gcalDeletes = [] } = await read('gcalDeletes')
      await chrome.storage.local.set({ gcalDeletes: [...gcalDeletes, link.id] })
    }
    return
  }
  await chrome.storage.local.set({ tasks: tasks.map((t) => (t.id === taskId ? { ...t, gcal: link } : t)) })
}

async function push(api, today) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const due = (await getTasks()).filter((t) => needsPush(t, today))
  for (const task of due) {
    if (task.gcal?.id && !task.day) {
      // Taken off the calendar here (no day any more): off Google's too.
      try {
        await api(`${EVENTS}/${encodeURIComponent(task.gcal.id)}`, { method: 'DELETE' })
      } catch (error) {
        if (!(error instanceof Gone)) throw error
      }
      await saveLink(task.id, null)
      continue
    }
    const body = taskToEvent(task, timeZone)
    let event
    if (task.gcal?.id) {
      try {
        event = await api(`${EVENTS}/${encodeURIComponent(task.gcal.id)}`, { method: 'PATCH', body })
      } catch (error) {
        if (!(error instanceof Gone)) throw error
        event = await api(EVENTS, { method: 'POST', body: withoutNulls(body) }) // deleted there, edited here since: put it back
      }
    } else {
      event = await api(EVENTS, { method: 'POST', body: withoutNulls(body) })
    }
    await saveLink(task.id, { id: event.id, etag: event.etag, sig: sigOf(task) })
  }

  // Edit times only matter while an edit is waiting to go up.
  const { gcalDirty = {} } = await read('gcalDirty')
  const tasks = await getTasks()
  const waiting = Object.fromEntries(Object.entries(gcalDirty).filter(([id]) => tasks.some((t) => t.id === id && needsPush(t, today))))
  if (Object.keys(waiting).length !== Object.keys(gcalDirty).length) await chrome.storage.local.set({ gcalDirty: waiting })
  return due.length
}

async function refreshBusy(api, primary, today, to) {
  const window = { from: today, to }
  const items = busyItems(primary.filter((e) => !isTaskEvent(e)), window)
  for (const cal of await otherCalendars(api)) {
    try {
      const events = await listEvents(api, cal.id, today, to)
      items.push(...busyItems(events, window).map((i) => ({ ...i, key: `${cal.id}:${i.key}` })))
    } catch (error) {
      if (error instanceof SignedOut) throw error
      console.warn(`[LivingOS] calendar ${cal.summary} skipped:`, error)
    }
  }
  const { gcalBusy } = await read('gcalBusy')
  if (JSON.stringify(gcalBusy?.items) !== JSON.stringify(items)) await chrome.storage.local.set({ gcalBusy: { items } })
}

async function failed(error) {
  const reason = error instanceof SignedOut ? 'signin' : error?.name === 'TimeoutError' || error instanceof TypeError ? 'offline' : String(error?.message ?? error)
  await setState({ error: reason })
  console.warn('[LivingOS] calendar sync stopped:', error)
}

async function syncNow() {
  const { gcal = {} } = await read('gcal')
  if (!gcal.connected) return
  const api = await session()
  if (!api) return setState({ error: 'signin' })
  try {
    const today = dayKey()
    const to = addDays(today, WINDOW_DAYS)
    await sendDeletes(api)
    const primary = await listEvents(api, 'primary', today, to)
    await pull(api, primary, today, to)
    await push(api, today)
    await refreshBusy(api, primary, today, to)
    await setState({ lastSync: Date.now(), error: null })
  } catch (error) {
    await failed(error)
  }
}

// After an edit here: send it, without reading Google again.
async function pushNow() {
  const { gcal = {} } = await read('gcal')
  if (!gcal.connected) return
  const api = await session()
  if (!api) return setState({ error: 'signin' })
  try {
    const sent = (await sendDeletes(api)) + (await push(api, dayKey()))
    if (sent) await setState({ lastSync: Date.now(), error: null })
  } catch (error) {
    await failed(error)
  }
}

let syncWaiting = false
export function sync() {
  if (syncWaiting) return
  syncWaiting = true
  queue(() => {
    syncWaiting = false
    return syncNow()
  }, 'sync')
}

// A new tab opened: catch up on what changed in Google, unless that happened in the last minute.
export async function syncSoon() {
  const { gcal = {} } = await read('gcal')
  if (gcal.connected && Date.now() - (gcal.lastSync ?? 0) > NEW_TAB_GAP) sync()
}

let pushTimer = null
// The task list changed. Linked tasks that went are deleted in Google; edits are timed (for
// conflicts) and sent a moment later, so a burst of changes goes up together.
export function tasksChanged(before, after) {
  const { deletes, edited } = diffTasks(before ?? [], after ?? [])
  if (!deletes.length && !edited.length) return
  queue(async () => {
    const { gcal = {}, gcalDirty = {}, gcalDeletes = [] } = await read(['gcal', 'gcalDirty', 'gcalDeletes'])
    // Deletes are kept even while disconnected, so connecting again doesn't bring those tasks back.
    if (!gcal.connected && !deletes.length) return
    const now = Date.now()
    if (gcal.connected) for (const id of edited) gcalDirty[id] = now
    await chrome.storage.local.set({ gcalDirty, gcalDeletes: [...new Set([...gcalDeletes, ...deletes])] })
  }, 'mark')
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => queue(pushNow, 'push'), PUSH_DELAY)
}

export async function ensureAlarm() {
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: EVERY_MIN })
}

// The page has just been given access (Chrome's sign-in window): start syncing.
export async function connect() {
  await setState({ connected: true, error: null })
  await ensureAlarm()
  sync()
}

// Hands back Google's access and stops, once any sync under way has finished. Tasks keep their
// links, so connecting again picks up where it left off.
export function disconnect() {
  return queue(async () => {
    const token = await getToken()
    if (token) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: 'POST' }).catch(() => {})
    await chrome.identity.clearAllCachedAuthTokens?.()
    await chrome.storage.local.set({ gcal: { connected: false }, gcalBusy: { items: [] }, gcalDirty: {} })
  }, 'disconnect')
}
