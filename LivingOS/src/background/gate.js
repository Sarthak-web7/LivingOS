// The gate: once the day's limit is used, or during a locked block, redirect rules swap a listed site
// for gate.html before it loads (before that, listed sites open freely and the time counts),
// and passes that lift the rule for one site for a set number of minutes.
// A pass is a break (method 'boss', won in a fight), a task pass ('task', for one task, never counted against the limit)
// or an emergency pass ('emergency', 5 minutes). A locked block shuts every listed site (lock.js).
import { dayKey, midnightOf } from '../shared/dates.js'
import { passFor, sitesShut, taskPassMinutes } from '../shared/gateFlow.js'
import { lockedNow, nextLockStartMin, passesToEnd } from '../shared/lock.js'
import { getSettings } from '../shared/settings.js'
import { distractedSeconds, getDay } from '../shared/store.js'
import { hostOf, matchDomain } from '../shared/sites.js'
import { getTasks } from '../shared/tasks.js'
import { addWorth } from '../shared/worth.js'
import { updateDay } from './day.js'

const PASS_ALARM = 'pass:'

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// gate.html for `target`; `state` says why the tab is there (expired, ended, gated, break) and
// `method` how the pass that just ended was opened.
export function gateUrl(target, state, method = null) {
  const base = chrome.runtime.getURL('gate.html')
  const query = [state && `state=${state}`, method && `m=${method}`].filter(Boolean).join('&')
  return `${base}${query ? `?${query}` : ''}#${target}`
}

const minutesOf = (ms) => {
  const d = new Date(ms)
  return d.getHours() * 60 + d.getMinutes()
}

async function getPasses() {
  const { passes = {} } = await chrome.storage.local.get('passes')
  const now = Date.now()
  for (const [domain, pass] of Object.entries(passes)) if (pass.end <= now) delete passes[domain]
  return passes
}

// The listed sites that are shut now: none before the limit, then every one without a live pass.
async function gatedNow(settings, passes) {
  const now = Date.now()
  const lock = lockedNow(await getTasks(), dayKey(now), minutesOf(now))
  const shut = sitesShut({ lock, budgetMin: settings.budgetMin, distractedSec: distractedSeconds(await getDay()) })
  return shut ? settings.sites.filter((d) => !passes[d]) : []
}

// Shuts the sites when the limit is crossed or a lock starts, and opens them again when the lock ends
// or a new day starts. Runs after every tick, so it rebuilds the rules only when something changed.
export async function sweepLimit() {
  const gated = await gatedNow(await getSettings(), await getPasses())
  const { gatedDomains } = await chrome.storage.local.get('gatedDomains')
  if (JSON.stringify(gated) !== JSON.stringify(gatedDomains)) await rebuildRules()
}

// Replaces every dynamic rule with one redirect per site that is shut (gatedNow).
// Tabs already open on a site that has just become gated are sent to the gate too,
// unless the caller sends them itself.
export async function rebuildRules({ redirectNew = true } = {}) {
  const settings = await getSettings()
  const passes = await getPasses()
  const gated = await gatedNow(settings, passes)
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

async function sendTabsToGate(domains, state, method = null) {
  const tabs = await chrome.tabs.query({})
  for (const tab of tabs) {
    if (tab.url && matchDomain(hostOf(tab.url), domains)) {
      await chrome.tabs.update(tab.id, { url: gateUrl(tab.url, state, method) }).catch(() => {})
    }
  }
}

// method: 'boss' | 'task' | 'emergency'; taskId for 'task'. During a locked block only an emergency
// pass or the locked task's own task pass starts; a break ends when the next locked block starts.
export async function startPass({ domain, minutes, method, taskId }) {
  const settings = await getSettings()
  if (!settings.sites.includes(domain)) return { ok: false, reason: 'not-listed' }
  const now = Date.now()
  const today = dayKey(now)
  const nowMin = minutesOf(now)
  const tasks = await getTasks()
  const lock = lockedNow(tasks, today, nowMin)
  if (lock && (method === 'boss' || (method === 'task' && taskId !== lock.id))) return { ok: false, reason: 'locked' }
  const lockStart = method === 'boss' ? nextLockStartMin(tasks, today, nowMin) : null
  const lockStartMs = lockStart == null ? null : midnightOf(now) + lockStart * 60_000
  const r = passFor({ method, minutes, taskId, now, lockStartMs })
  if (!r.ok) return r
  const passes = await getPasses()
  passes[domain] = r.pass
  await chrome.storage.local.set({ passes })
  await updateDay((day) => {
    day.gate.passes += 1
    if (method === 'boss') day.gate.breaks += 1
    if (method === 'task') day.gate.taskPasses += 1
    if (method === 'emergency') day.gate.emergencies += 1
  })
  await chrome.alarms.create(PASS_ALARM + domain, { when: r.pass.end })
  await rebuildRules()
  return { ok: true, minutes: r.pass.minutes }
}

// A task picked on YouTube's island: a task pass for it, so its videos are checked and none of the time
// counts against the limit. Only on YouTube, the one listed site with a focus mode.
export async function startVisit(url, taskId) {
  const settings = await getSettings()
  const domain = matchDomain(hostOf(url), settings.sites)
  const task = (await getTasks()).find((t) => t.id === taskId && !t.done)
  if (domain !== 'youtube.com' || !task) return { ok: false, reason: 'not-listed' }
  const now = Date.now()
  return startPass({ domain, method: 'task', taskId, minutes: taskPassMinutes(task, dayKey(now), minutesOf(now)) })
}

// state: 'expired' | 'ended' | 'gated' | 'break' (to the break steps, skipping the card).
export async function endPass(domain, state) {
  const { passes: stored = {} } = await chrome.storage.local.get('passes') // read before expired ones are dropped
  const method = stored[domain]?.method ?? null
  const passes = await getPasses()
  delete passes[domain]
  await chrome.storage.local.set({ passes })
  await chrome.alarms.clear(PASS_ALARM + domain)
  await rebuildRules({ redirectNew: false })
  await sendTabsToGate([domain], state, method)
}

// A locked block: the first time it's seen running (`lockSeen`), the passes live then end and their
// tabs go to the locked wall, except a task pass for the locked task. Runs on the checkpoint alarm
// and when tasks change, so turning a lock on mid-block applies at once.
export async function sweepLocks() {
  const now = Date.now()
  const today = dayKey(now)
  const lock = lockedNow(await getTasks(), today, minutesOf(now))
  const { lockSeen } = await chrome.storage.local.get('lockSeen')
  if (!lock) {
    if (lockSeen) await chrome.storage.local.remove('lockSeen')
    return
  }
  let seen = lockSeen
  if (seen?.id !== lock.id || seen?.day !== today) {
    seen = { id: lock.id, day: today, at: now }
    await chrome.storage.local.set({ lockSeen: seen })
  }
  for (const domain of passesToEnd(await getPasses(), lock, seen.at)) await endPass(domain, 'gated')
}

const WORTH_FIELD = { yes: 'worthYes', meh: 'worthMeh', no: 'worthNo' }

// A "Worth it?" answer when a break ended: kept in `worth` (the countdown reads it back) and counted.
export async function logWorth(domain, answer) {
  if (!WORTH_FIELD[answer]) return { ok: false, reason: 'answer' }
  const { worth = [] } = await chrome.storage.local.get('worth')
  await chrome.storage.local.set({ worth: addWorth(worth, { at: Date.now(), domain, answer }) })
  await logGate(WORTH_FIELD[answer])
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
