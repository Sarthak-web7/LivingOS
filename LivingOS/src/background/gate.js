// The gate: redirect rules that swap a listed site for gate.html before it loads,
// and passes that lift the rule for one site for a set number of minutes.
import { dayKey } from '../shared/dates.js'
import { getSettings } from '../shared/settings.js'
import { distractedSeconds, getDay } from '../shared/store.js'
import { hostOf, matchDomain } from '../shared/sites.js'
import { updateDay } from './day.js'

const PASS_ALARM = 'pass:'

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function gateUrl(target, state) {
  const base = chrome.runtime.getURL('gate.html')
  return `${base}${state ? `?state=${state}` : ''}#${target}`
}

async function getPasses() {
  const { passes = {} } = await chrome.storage.local.get('passes')
  const now = Date.now()
  for (const [domain, pass] of Object.entries(passes)) if (pass.end <= now) delete passes[domain]
  return passes
}

// Replaces every dynamic rule with one redirect per listed site that has no live pass.
// Tabs already open on a site that has just become gated are sent to the gate too,
// unless the caller sends them itself.
export async function rebuildRules({ redirectNew = true } = {}) {
  const settings = await getSettings()
  const passes = await getPasses()
  const gated = settings.sites.filter((d) => !passes[d])
  const base = chrome.runtime.getURL('gate.html')

  const existing = await chrome.declarativeNetRequest.getDynamicRules()
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: gated.map((domain, i) => ({
      id: i + 1,
      priority: 1,
      action: { type: 'redirect', redirect: { regexSubstitution: `${base}#\\0` } },
      condition: {
        regexFilter: `^https?://([^/?#]*\\.)?${escapeRegex(domain)}([/:?#].*)?$`,
        resourceTypes: ['main_frame'],
      },
    })),
  })

  const { gatedDomains = [] } = await chrome.storage.local.get('gatedDomains')
  const newlyGated = gated.filter((d) => !gatedDomains.includes(d))
  await chrome.storage.local.set({ gatedDomains: gated, passes })
  if (redirectNew && newlyGated.length && settings.setupDone) await sendTabsToGate(newlyGated, 'gated')
}

async function sendTabsToGate(domains, state) {
  const tabs = await chrome.tabs.query({})
  for (const tab of tabs) {
    if (tab.url && matchDomain(hostOf(tab.url), domains)) {
      await chrome.tabs.update(tab.id, { url: gateUrl(tab.url, state) }).catch(() => {})
    }
  }
}

// Minutes of distraction budget left today.
export async function budgetLeftMin() {
  const settings = await getSettings()
  const day = await getDay()
  return settings.budgetMin - Math.floor(distractedSeconds(day) / 60)
}

// method: 'wait' | 'boss' | 'emergency'
export async function startPass({ domain, minutes, method }) {
  const settings = await getSettings()
  if (!settings.sites.includes(domain)) return { ok: false, reason: 'not-listed' }
  const left = await budgetLeftMin()
  if (method !== 'emergency') {
    if (left <= 0) return { ok: false, reason: 'budget' }
    minutes = Math.min(minutes, left)
  }
  const now = Date.now()
  const passes = await getPasses()
  passes[domain] = { start: now, end: now + minutes * 60_000, minutes, method }
  await chrome.storage.local.set({ passes })
  await updateDay((day) => {
    day.gate.passes += 1
    if (method === 'emergency') day.gate.emergencies += 1
  })
  await chrome.alarms.create(PASS_ALARM + domain, { when: passes[domain].end })
  await rebuildRules()
  return { ok: true, minutes }
}

export async function endPass(domain, state) {
  const passes = await getPasses()
  delete passes[domain]
  await chrome.storage.local.set({ passes })
  await chrome.alarms.clear(PASS_ALARM + domain)
  await rebuildRules({ redirectNew: false })
  await sendTabsToGate([domain], state)
}

// Ends passes whose alarm was missed (Chrome was closed or asleep when it was due).
export async function sweep() {
  const { passes = {} } = await chrome.storage.local.get('passes')
  const now = Date.now()
  for (const [domain, pass] of Object.entries(passes)) {
    if (pass.end <= now) await endPass(domain, 'expired')
  }
}

export function isPassAlarm(name) {
  return name.startsWith(PASS_ALARM)
}

export function passAlarmDomain(name) {
  return name.slice(PASS_ALARM.length)
}

export async function logGate(field) {
  await updateDay((day) => {
    if (field in day.gate) day.gate[field] += 1
  }, dayKey())
}
