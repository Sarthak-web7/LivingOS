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

test("the quiet island's play button starts the timer for the task on now", async () => {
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

const workedToday = (seconds) => chrome.storage.local.set({ [dayStoreKey(dayKey())]: { ...normalizeDay(null), tasks: seconds } })

test('a task marks itself done once its planned time is in', async () => {
  await chrome.storage.local.set({ tasks: [ml({ estimate: 30 }), ml({ id: 'essay', estimate: 30 }), ml({ id: 'loose' })] })
  await workedToday({ ml: 1800, essay: 1799, loose: 99999 })
  await counter.tick()
  const { tasks } = await chrome.storage.local.get('tasks')
  assert.deepEqual(tasks.map((t) => t.done), [true, false, false])
  assert.ok(tasks[0].doneAt > 0)
})

test("a running timer keeps going when its task marks itself done, and Stop still ends it", async () => {
  const now = Date.now()
  await chrome.storage.local.set({
    tasks: [ml({ estimate: 30 })],
    timer: { taskId: 'ml', startedAt: now - 1_800_000, accMs: 1_800_000, runningSince: now, lastSeen: now },
  })
  await workedToday({ ml: 1800 })
  await counter.tick()
  await counter.tick()
  const got = await chrome.storage.local.get(['tasks', 'timer'])
  assert.equal(got.tasks[0].done, true)
  assert.equal(got.timer?.taskId, 'ml')
  await counter.timer('stop')
  assert.equal((await chrome.storage.local.get('timer')).timer, null)
})
