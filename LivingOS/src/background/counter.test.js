// The worker's island presses, against a stand-in Chrome. Run with: npm test
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from '../shared/dates.js'
import { dayStoreKey, normalizeDay } from '../shared/store.js'
import { fakeChrome } from './fake-chrome.js'
import * as counter from './counter.js'

beforeEach(() => {
  const c = fakeChrome()
  c.windows = { getAll: async () => [] }
  c.idle = { queryState: async () => 'active' }
  c.tabs = { sendMessage: async () => {} }
  globalThis.chrome = c
})

const sender = { tab: { id: 1, url: 'https://stackoverflow.com/questions/1' } }
const ml = (f) => ({ id: 'ml', title: 'ML', day: dayKey(), done: false, doneAt: null, sites: [], helpers: [], ...f })

test("the quiet island's list starts the timer for the task you pick", async () => {
  await chrome.storage.local.set({ tasks: [ml()] })
  await counter.act({ action: 'start', taskId: 'ml' }, sender)
  const { timer } = await chrome.storage.local.get('timer')
  assert.equal(timer?.taskId, 'ml')
  assert.ok(timer.runningSince > 0)
})

test("the island can't mark a task done or not done: that's the schedule's tick", async () => {
  await chrome.storage.local.set({ tasks: [ml(), { ...ml({ id: 'essay' }), done: true, doneAt: 5 }] })
  await counter.act({ action: 'done', taskId: 'ml' }, sender)
  await counter.act({ action: 'undone', taskId: 'essay' }, sender)
  const { tasks } = await chrome.storage.local.get('tasks')
  assert.deepEqual(tasks.map((t) => t.done), [false, true])
})

const workedToday = (seconds, byYou = {}) => chrome.storage.local.set({ [dayStoreKey(dayKey())]: { ...normalizeDay(null), tasks: seconds, byYou } })

test('a task marks itself done once its planned time is in on its sites', async () => {
  await chrome.storage.local.set({ tasks: [ml({ estimate: 30 }), ml({ id: 'essay', estimate: 30 }), ml({ id: 'loose' })] })
  await workedToday({ ml: 1800, essay: 1799, loose: 99999 })
  await counter.tick()
  const { tasks, doneAsk } = await chrome.storage.local.get(['tasks', 'doneAsk'])
  assert.deepEqual(tasks.map((t) => t.done), [true, false, false])
  assert.ok(tasks[0].doneAt > 0)
  assert.equal(doneAsk?.open ?? null, null, 'nothing to ask')
})

const timerOn = (taskId, ms) => {
  const now = Date.now()
  return { taskId, startedAt: now - ms, accMs: ms, runningSince: now, lastSeen: now }
}

test('time in with the timer asks once instead; Done marks it and stops the timer', async () => {
  await chrome.storage.local.set({ tasks: [ml({ id: 'read', estimate: 30 })], timer: timerOn('read', 1_800_000) })
  await workedToday({ read: 1800 }, { read: 1800 })
  await counter.tick()
  let got = await chrome.storage.local.get(['tasks', 'timer', 'doneAsk'])
  assert.equal(got.tasks[0].done, false, 'not marked by itself')
  assert.equal(got.doneAsk.open.taskId, 'read')
  assert.equal(got.timer?.taskId, 'read', 'the timer keeps going')
  await counter.act({ action: 'answer', id: 'done:read', choice: 'yes' }, sender)
  got = await chrome.storage.local.get(['tasks', 'timer', 'doneAsk'])
  assert.equal(got.tasks[0].done, true)
  assert.equal(got.timer, null)
  assert.equal(got.doneAsk.open, null)
})

test('Not yet closes the question for the day; the timer keeps going', async () => {
  await chrome.storage.local.set({ tasks: [ml({ id: 'read', estimate: 30 })], timer: timerOn('read', 1_800_000) })
  await workedToday({ read: 1800 }, { read: 1800 })
  await counter.tick()
  await counter.act({ action: 'answer', id: 'done:read', choice: 'no' }, sender)
  await counter.tick()
  const got = await chrome.storage.local.get(['tasks', 'timer', 'doneAsk'])
  assert.equal(got.tasks[0].done, false)
  assert.equal(got.timer?.taskId, 'read')
  assert.equal(got.doneAsk.open, null, 'asked once')
})

test('Undo after × brings the island back in that tab', async () => {
  await chrome.storage.local.set({ tasks: [ml()] })
  await counter.act({ action: 'dismiss' }, sender)
  assert.ok((await chrome.storage.session.get('dismissed')).dismissed[1] > 0)
  await counter.act({ action: 'undismiss' }, sender)
  assert.equal((await chrome.storage.session.get('dismissed')).dismissed[1], undefined)
})

test('the popup can tell the island was hidden in a tab, and bring it back there', async () => {
  const page = { tabId: 1, url: sender.tab.url }
  const hidden = async (p = page) => (await counter.overlayHidden(p)).hidden
  assert.equal(await hidden(), false)
  await counter.act({ action: 'dismiss' }, sender)
  assert.equal(await hidden(), true)
  assert.equal(await hidden({ ...page, tabId: 2 }), false)
  await counter.showOverlay(page)
  assert.equal(await hidden(), false)
})

test("an island that's off, or a page that can't have one, isn't hidden", async () => {
  assert.equal((await counter.overlayHidden({ tabId: 1, url: 'chrome://extensions' })).hidden, false)
  await chrome.storage.local.set({ settings: { island: false } })
  assert.equal((await counter.overlayHidden({ tabId: 1, url: sender.tab.url })).hidden, false)
})
