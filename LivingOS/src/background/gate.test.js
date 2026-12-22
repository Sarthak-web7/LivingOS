// The worker's gate: passes, locks and "Worth it?", against a stand-in Chrome. Run with: npm test
import { test, beforeEach, afterEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { dayStoreKey } from '../shared/store.js'
import { fakeChrome } from './fake-chrome.js'
import * as gate from './gate.js'

const TODAY = '2026-12-22'
const at = (h, m) => new Date(2026, 11, 22, h, m).getTime()
let tabs

beforeEach(async () => {
  mock.timers.enable({ apis: ['Date'], now: at(9, 57) })
  const c = fakeChrome()
  tabs = [{ id: 1, url: 'https://www.youtube.com/watch?v=a' }]
  c.runtime = { getURL: (p) => `chrome-extension://x/${p}` }
  c.alarms = { create: async () => {}, clear: async () => {} }
  c.declarativeNetRequest = { getDynamicRules: async () => [], updateDynamicRules: async () => {} }
  c.tabs = {
    query: async () => tabs,
    update: async (id, { url }) => {
      tabs.find((t) => t.id === id).url = url
    },
  }
  globalThis.chrome = c
  await chrome.storage.local.set({ settings: { setupDone: true, sites: ['youtube.com', 'instagram.com'], budgetMin: 60 } })
})

afterEach(() => mock.timers.reset())

const lab = { id: 'lab', title: 'Lab 3', day: TODAY, start: '10:00', estimate: 60, locked: true }
const gateOf = async () => (await chrome.storage.local.get(dayStoreKey(TODAY)))[dayStoreKey(TODAY)].gate

test('a break taken just before a locked block ends when the block starts', async () => {
  await chrome.storage.local.set({ tasks: [lab] })
  const r = await gate.startPass({ domain: 'youtube.com', minutes: 10, method: 'boss' })
  assert.equal(r.ok, true)
  const { passes } = await chrome.storage.local.get('passes')
  assert.equal(passes['youtube.com'].end, at(10, 0))
  const g = await gateOf()
  assert.deepEqual([g.passes, g.breaks, g.taskPasses], [1, 1, 0])
})

test('past the limit a break still starts, and a task pass keeps its task and is not a break', async () => {
  await chrome.storage.local.set({ [dayStoreKey(TODAY)]: { segs: [[0, 3600, 'd']], sites: {}, tasks: {}, byYou: {} } })
  assert.deepEqual(await gate.startPass({ domain: 'instagram.com', minutes: 10, method: 'boss' }), { ok: true, minutes: 10 })
  const r = await gate.startPass({ domain: 'youtube.com', minutes: 40, method: 'task', taskId: 'lab' })
  assert.deepEqual(r, { ok: true, minutes: 40 })
  const { passes } = await chrome.storage.local.get('passes')
  assert.equal(passes['youtube.com'].taskId, 'lab')
  const g = await gateOf()
  assert.deepEqual([g.passes, g.breaks, g.taskPasses], [2, 1, 1])
})

test('during a locked block, no break and no other task pass starts; its own task pass does', async () => {
  mock.timers.setTime(at(10, 30))
  await chrome.storage.local.set({ tasks: [lab] })
  assert.deepEqual(await gate.startPass({ domain: 'youtube.com', minutes: 10, method: 'boss' }), { ok: false, reason: 'locked' })
  assert.deepEqual(await gate.startPass({ domain: 'youtube.com', minutes: 15, method: 'task', taskId: 'other' }), { ok: false, reason: 'locked' })
  assert.equal((await gate.startPass({ domain: 'youtube.com', minutes: 30, method: 'task', taskId: 'lab' })).ok, true)
})

test('a pass that runs out sends its tabs to the gate with how it was opened', async () => {
  await gate.startPass({ domain: 'youtube.com', minutes: 10, method: 'boss' })
  mock.timers.setTime(at(10, 8))
  await gate.endPass('youtube.com', 'expired')
  assert.equal(tabs[0].url, 'chrome-extension://x/gate.html?state=expired&m=boss#https://www.youtube.com/watch?v=a')
})

test('a lock ends the breaks live when it starts, and keeps its own task pass', async () => {
  tabs.push({ id: 2, url: 'https://www.instagram.com/' })
  await gate.startPass({ domain: 'instagram.com', minutes: 30, method: 'emergency' })
  await gate.startPass({ domain: 'youtube.com', minutes: 30, method: 'task', taskId: 'lab' })
  mock.timers.setTime(at(10, 1))
  await chrome.storage.local.set({ tasks: [lab] })
  await gate.sweepLocks()
  const { passes, lockSeen } = await chrome.storage.local.get(['passes', 'lockSeen'])
  assert.deepEqual(Object.keys(passes), ['youtube.com'])
  assert.deepEqual(lockSeen, { id: 'lab', day: TODAY, at: at(10, 1) })
  assert.match(tabs[1].url, /gate\.html\?state=gated&m=emergency#/)

  await gate.startPass({ domain: 'instagram.com', minutes: 5, method: 'emergency' })
  mock.timers.setTime(at(10, 2))
  await gate.sweepLocks()
  assert.ok((await chrome.storage.local.get('passes')).passes['instagram.com'], 'an emergency pass opened on the locked wall stays')
})

test('a lock that is over is forgotten', async () => {
  await chrome.storage.local.set({ tasks: [lab], lockSeen: { id: 'lab', day: TODAY, at: at(10, 0) } })
  mock.timers.setTime(at(11, 0))
  await gate.sweepLocks()
  assert.equal((await chrome.storage.local.get('lockSeen')).lockSeen, undefined)
})

test('"Worth it?" answers are kept and counted', async () => {
  await gate.logWorth('youtube.com', 'no')
  await gate.logWorth('youtube.com', 'meh')
  const { worth } = await chrome.storage.local.get('worth')
  assert.deepEqual(worth.map((w) => [w.domain, w.answer]), [['youtube.com', 'no'], ['youtube.com', 'meh']])
  const g = await gateOf()
  assert.deepEqual([g.worthYes, g.worthMeh, g.worthNo], [0, 1, 1])
})

const spent = (sec) => ({ [dayStoreKey(TODAY)]: { segs: [[0, sec, 'd']], sites: {}, tasks: {}, byYou: {} } })
const gated = async () => (await chrome.storage.local.get('gatedDomains')).gatedDomains

test('before the limit the sites are open; crossing it sends their tabs to the gate', async () => {
  let rules
  chrome.declarativeNetRequest.updateDynamicRules = async ({ addRules }) => (rules = addRules)
  await chrome.storage.local.set(spent(3599))
  await gate.sweepLimit()
  assert.deepEqual([await gated(), rules], [[], []])
  assert.match(tabs[0].url, /^https:/)
  await chrome.storage.local.set(spent(3600))
  await gate.sweepLimit()
  assert.deepEqual(await gated(), ['youtube.com', 'instagram.com'])
  assert.equal(rules.length, 2)
  assert.match(tabs[0].url, /gate\.html\?state=gated#/)
})

test('past the limit a pass keeps its site open; a new day opens them all', async () => {
  await chrome.storage.local.set(spent(3600))
  await gate.sweepLimit()
  await gate.startPass({ domain: 'youtube.com', minutes: 10, method: 'boss' })
  assert.deepEqual(await gated(), ['instagram.com'])
  mock.timers.setTime(new Date(2026, 11, 23, 0, 1).getTime())
  await gate.sweepLimit()
  assert.deepEqual(await gated(), [])
})

test('a locked block shuts the sites with minutes left, and opens them when it ends', async () => {
  await chrome.storage.local.set({ tasks: [lab] })
  await gate.sweepLimit()
  assert.deepEqual(await gated(), [])
  mock.timers.setTime(at(10, 0))
  await gate.sweepLimit()
  assert.deepEqual(await gated(), ['youtube.com', 'instagram.com'])
  mock.timers.setTime(at(11, 0))
  await gate.sweepLimit()
  assert.deepEqual(await gated(), [])
})

test("a task picked on YouTube's island starts its task pass; elsewhere it doesn't", async () => {
  await chrome.storage.local.set({ tasks: [{ ...lab, locked: false }] })
  mock.timers.setTime(at(10, 20))
  assert.deepEqual(await gate.startVisit('https://www.youtube.com/watch?v=a', 'lab'), { ok: true, minutes: 40 })
  assert.equal((await gate.startVisit('https://www.instagram.com/', 'lab')).ok, false)
})
