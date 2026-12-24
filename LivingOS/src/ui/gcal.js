// Connecting Google Calendar from a page. Chrome's own Google sign-in window asks for access;
// once given, the worker takes over (src/background/calendar.js).
import { send } from '../shared/store.js'

export const CALENDAR_GUIDE = 'https://github.com/Sarthak-web7/LivingOS/blob/main/LivingOS/docs/google-calendar.md'

// Whether this build carries a Google client to sign in with (GOOGLE_CLIENT_ID, vite.config.js).
export const calendarBuilt = () => Boolean(chrome.runtime.getManifest().oauth2?.client_id)

// Resolves to { ok } once connected, or { ok: false, reason } when not. Closing Google's window
// isn't an error worth showing: reason is null then.
export async function connectCalendar() {
  try {
    const result = await chrome.identity.getAuthToken({ interactive: true })
    const token = typeof result === 'string' ? result : result?.token
    if (!token) return { ok: false, reason: 'Google gave no access.' }
  } catch (error) {
    const text = String(error?.message ?? error)
    return { ok: false, reason: /did not approve|cancel|closed/i.test(text) ? null : text }
  }
  await send('gcal:connect')
  return { ok: true }
}

export const syncCalendar = () => send('gcal:sync')
export const disconnectCalendar = () => send('gcal:disconnect')

// 'Synced just now', 'Synced 12 min ago', or what's wrong.
export function calendarStatus(gcal, now = Date.now()) {
  if (gcal.error === 'signin') return 'Signed out of Google. Reconnect to keep syncing.'
  if (gcal.error === 'offline') return "Couldn't reach Google. Trying again in a few minutes."
  if (gcal.error) return `Sync stopped: ${gcal.error}`
  if (!gcal.lastSync) return 'Syncing…'
  const min = Math.floor((now - gcal.lastSync) / 60000)
  if (min < 1) return 'Synced just now'
  if (min < 60) return `Synced ${min} min ago`
  return `Synced ${new Date(gcal.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}
