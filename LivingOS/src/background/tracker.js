// Time tracking for every site, as a stopwatch.
//
// `session` in storage is the site on screen right now and when that started:
//   { host: 'youtube.com', startedAt: 1765000000000 }
// When anything changes (tab, page, window, idle) or the checkpoint alarm fires,
// sync() credits the seconds since startedAt to today and starts a new session.
import { getSettings } from '../shared/settings.js'
import { hostOf, matchDomain } from '../shared/sites.js'
import { addSegment, updateDay } from './day.js'

// The checkpoint runs every 30 s, so a longer gap means the computer slept or Chrome was closed.
const MAX_GAP_MS = 90_000
const IDLE_AFTER_SEC = 120

export async function sync() {
  const now = Date.now()
  const { session } = await chrome.storage.local.get('session')

  if (session) {
    const ms = Math.min(now - session.startedAt, MAX_GAP_MS)
    if (ms >= 1000) {
      const settings = await getSettings()
      const kind = matchDomain(session.host, settings.sites) ? 'd' : 'n'
      await updateDay((day) => {
        const seconds = addSegment(day, now - ms, now, kind)
        day.sites[session.host] = (day.sites[session.host] ?? 0) + seconds
      })
    }
  }

  const host = await watchedHost()
  await chrome.storage.local.set({ session: host ? { host, startedAt: now } : null })
}

// The site you're looking at: the active tab of the focused Chrome window.
// Audio keeps it counting when Chrome is in the background or you're idle (a video playing).
async function watchedHost() {
  let win
  try {
    win = await chrome.windows.getLastFocused({ populate: true })
  } catch {
    return ''
  }
  if (!win || win.state === 'minimized') return ''
  const tab = win.tabs?.find((t) => t.active)
  const host = tab?.url ? hostOf(tab.url) : ''
  if (!host) return ''
  if (tab.audible) return host
  if (!win.focused) return ''
  const idle = await chrome.idle.queryState(IDLE_AFTER_SEC)
  return idle === 'active' ? host : ''
}

export function setupIdle() {
  chrome.idle.setDetectionInterval(IDLE_AFTER_SEC)
}
