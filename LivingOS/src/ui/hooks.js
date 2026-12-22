import { useEffect, useState } from 'react'
import { dayKey } from '../shared/dates.js'
import { emptyInbox } from '../shared/notices.js'
import { withNtpDefaults } from '../shared/ntp.js'
import { DEFAULT_SETTINGS, getSettings } from '../shared/settings.js'
import { dayStoreKey, normalizeDay } from '../shared/store.js'
import { withTaskDefaults } from '../shared/tasks.js'

// The current time, re-rendered every `ms`.
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

const KEYS = ['settings', 'pending', 'tasks', 'timer', 'passes', 'taskTime', 'ntp', 'recentSearches', 'ritual', 'gcal', 'gcalBusy', 'inbox', 'doneAsk', 'worth', 'nextSteps', 'gatedDomains']

// Everything a page needs from storage, kept live. Null until the first read lands
// (a few milliseconds; pages render nothing until then rather than a spinner).
export function useData() {
  const [data, setData] = useState(null)
  const today = dayKey(useNow(60_000))

  useEffect(() => {
    let cancelled = false
    const dayKeyName = dayStoreKey(today)

    async function read() {
      const settings = await getSettings()
      const raw = await chrome.storage.local.get([...KEYS, dayKeyName])
      if (cancelled) return
      setData({
        today,
        settings,
        pending: raw.pending ?? null,
        tasks: (raw.tasks ?? []).map(withTaskDefaults),
        timer: raw.timer ?? null, // the manual timer: { taskId, startedAt, accMs, runningSince, lastSeen }
        passes: raw.passes ?? {},
        taskTime: raw.taskTime ?? {},
        day: normalizeDay(raw[dayKeyName]),
        ntp: withNtpDefaults(raw.ntp),
        recent: raw.recentSearches ?? [],
        ritual: raw.ritual ?? {},
        gcal: raw.gcal ?? { connected: false }, // Google Calendar: { connected, lastSync, error }
        busy: raw.gcal?.connected ? (raw.gcalBusy?.items ?? []) : [], // its busy time, from gcal.js busyItems()
        inbox: raw.inbox ?? emptyInbox(), // notifications (notices.js), written by the worker
        doneAsk: raw.doneAsk ?? null, // "Done with it?" (plan.js nextAsk), for the list's Needs you
        worth: raw.worth ?? [], // "Worth it?" answers (worth.js), for the gate's card
        gated: raw.gatedDomains ?? settings.sites, // the listed sites shut right now (none before the limit), from the worker
        nextSteps: raw.nextSteps ?? null, // next steps typed at the gate today (gateFlow.js setNextStep)
      })
    }

    read()
    const onChanged = (changes, area) => {
      if (area !== 'local') return
      if (KEYS.some((k) => k in changes) || dayKeyName in changes) read()
    }
    chrome.storage.onChanged.addListener(onChanged)
    return () => {
      cancelled = true
      chrome.storage.onChanged.removeListener(onChanged)
    }
  }, [today])

  return data
}

export { DEFAULT_SETTINGS }

// Current hash route: '#/time' -> '/time'.
export function useRoute() {
  const read = () => (location.hash.replace(/^#/, '') || '/').split('?')[0]
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onHash = () => setRoute(read())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  return route
}

export function go(route) {
  location.hash = route
}
