// The worker's notifications against a stand-in Chrome: Windows notifications, the review, drift answers.
// Run with: npm test
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, dayKey } from '../shared/dates.js'
import { DEFAULT_SETTINGS } from '../shared/settings.js'
import { fakeChrome } from './fake-chrome.js'
import * as counter from './counter.js'
import * as notify from './notify.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const TODAY = dayKey(T0)
const realNow = Date.now
let sent
let opened
let windows

beforeEach(() => {
  Date.now = () => T0
  sent = []
  opened = []
  windows = []
  const c = fakeChrome()
  c.windows = { getAll: async () => windows }
  c.idle = { queryState: async () => 'active' }
  c.tabs = { sendMessage: async () => {}, create: async (o) => (opened.push(o.url), { id: 9, windowId: 1 }) }
  c.notifications = { create: async (id) => sent.push(id), clear: () => {} }
  c.runtime = { getURL: (p) => p }
  globalThis.chrome = c
})

afterEach(() => {
  Date.now = realNow
})

const task = (id, f) => ({ id, title: id.toUpperCase(), day: TODAY, done: false, doneAt: null, order: 0, sites: [], helpers: [], start: null, estimate: 60, ...f })
const sender = { tab: { id: 1, url: 'https://news.example.com/' } }
const get = async (k) => (await chrome.storage.local.get(k))[k]

test("a block about to start goes to Windows when Chrome isn't in front, once", async () => {
  await chrome.storage.local.set({ tasks: [task('a', { start: '10:04' })] })
  await counter.tick()
  await counter.tick()
  assert.deepEqual(sent, [`soon:a:${TODAY}`])
  const inbox = await get('inbox')
  assert.equal(inbox.items[0].id, `soon:a:${TODAY}`)
  assert.ok(inbox.items[0].sysAt > 0)
})

test('no Windows notification while Chrome is in front', async () => {
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  await chrome.storage.local.set({ tasks: [task('a', { start: '10:04' })] })
  await counter.tick()
  assert.deepEqual(sent, [])
  const inbox = await get('inbox')
  assert.equal(inbox.items.length, 1)
  assert.equal(inbox.items[0].seen, false)
})

test('no Windows notification with them turned off', async () => {
  await chrome.storage.local.set({ settings: { ...DEFAULT_SETTINGS, systemNotify: false }, tasks: [task('a', { start: '10:04' })] })
  await counter.tick()
  assert.deepEqual(sent, [])
})

const reviewNow = { ...DEFAULT_SETTINGS, setupDone: true, dayStart: '08:00', dayEnd: '10:20' }

test("the review opens with open tasks and settles when they're done", async () => {
  await chrome.storage.local.set({ settings: reviewNow, tasks: [task('a', { start: '08:00' })] })
  await counter.tick()
  let review = (await get('inbox')).items.find((i) => i.id === `review:${TODAY}`)
  assert.equal(review?.open, true)
  assert.equal(review.after, '. 1 open')
  await notify.act({ action: 'review', op: 'done', taskId: 'a' }, (await counter.tick()).s)
  await counter.tick()
  const tasks = await get('tasks')
  assert.equal(tasks[0].done, true)
  review = (await get('inbox')).items.find((i) => i.id === `review:${TODAY}`)
  assert.deepEqual([review.open, review.answer], [false, 'settled'])
})

test('Tomorrow moves the task', async () => {
  await chrome.storage.local.set({ settings: reviewNow, tasks: [task('a', { start: '08:00' })] })
  await counter.act({ action: 'review', op: 'tomorrow', taskId: 'a' }, sender)
  const tasks = await get('tasks')
  assert.deepEqual([tasks[0].day, tasks[0].start], [addDays(TODAY, 1), '08:00'])
})

test('All to tomorrow skips a repeated session', async () => {
  await chrome.storage.local.set({ settings: reviewNow, tasks: [task('a', { start: '08:00' }), task('b', { start: '09:00', series: 's' })] })
  await counter.act({ action: 'review', op: 'all' }, sender)
  const tasks = await get('tasks')
  assert.deepEqual(tasks.map((t) => t.day), [addDays(TODAY, 1), TODAY])
})

test('Later hides the review on the island for 30 minutes', async () => {
  await chrome.storage.local.set({ settings: reviewNow, tasks: [task('a', { start: '08:00' })] })
  await counter.tick()
  await counter.act({ action: 'review', op: 'later' }, sender)
  const review = (await get('inbox')).items.find((i) => i.id === `review:${TODAY}`)
  assert.equal(review.laterUntil, T0 + 1_800_000)
})

const driftOpen = (taskId) => ({
  items: [{ id: 'drift:1', kind: 'drift', day: TODAY, at: T0 - 1000, open: true, before: '', strong: '45m', after: ' off your tasks', taskId, seen: true, shownAt: T0 - 1000, data: { offMin: 45 } }],
  lastInterrupt: T0 - 1000,
})

test("drift Back opens the task's site", async () => {
  await chrome.storage.local.set({
    tasks: [task('ml', { sites: ['coursera.org/learn/ml'], start: '09:30' })],
    inbox: driftOpen('ml'),
    driftClock: { day: TODAY, at: T0, lastUse: T0, offMs: 2_700_000, quietUntil: 0, notToday: false },
  })
  await counter.act({ action: 'drift', id: 'drift:1', answer: 'back' }, sender)
  assert.deepEqual(opened, ['https://coursera.org/learn/ml'])
  const item = (await get('inbox')).items[0]
  assert.deepEqual([item.open, item.answer], [false, 'back'])
  assert.equal((await get('driftClock')).offMs, 0)
})

test('drift Back starts the timer for a task with no site', async () => {
  await chrome.storage.local.set({ tasks: [task('essay', { start: '09:30' })], inbox: driftOpen('essay') })
  await counter.act({ action: 'drift', id: 'drift:1', answer: 'back' }, sender)
  assert.deepEqual(opened, [])
  assert.equal((await get('timer'))?.taskId, 'essay')
})

test('Taking a break keeps the drift check quiet for 30 minutes', async () => {
  await chrome.storage.local.set({ tasks: [task('essay', { start: '09:30' })], inbox: driftOpen('essay') })
  await counter.act({ action: 'drift', id: 'drift:1', answer: 'break' }, sender)
  assert.equal((await get('driftClock')).quietUntil, T0 + 1_800_000)
  assert.equal((await get('inbox')).items[0].answer, 'break')
})

test('a drift check opens after 45 minutes off tasks, with the task to go back to', async () => {
  await chrome.storage.local.set({
    settings: { ...DEFAULT_SETTINGS, setupDone: true },
    tasks: [task('essay', { start: '09:30' })],
    driftClock: { day: TODAY, at: T0 - 30_000, lastUse: T0 - 30_000, offMs: 2_690_000, quietUntil: 0, notToday: false },
  })
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  await counter.tick()
  const drift = (await get('inbox')).items.find((i) => i.kind === 'drift')
  assert.equal(drift?.open, true)
  assert.equal(drift.taskId, 'essay')
  assert.equal(drift.strong, '45m')
})

test('opening the list marks everything seen', async () => {
  await chrome.storage.local.set({ tasks: [task('a', { start: '10:04' })] })
  await counter.tick()
  await counter.notice({ action: 'seen' })
  assert.deepEqual((await get('inbox')).items.map((i) => i.seen), [true])
})

test('a Windows notification click opens the task site and marks it seen', async () => {
  await chrome.storage.local.set({ tasks: [task('ml', { sites: ['coursera.org/learn/ml'], start: '10:04' })] })
  await counter.tick()
  await notify.clicked(`soon:ml:${TODAY}`)
  assert.deepEqual(opened, ['https://coursera.org/learn/ml'])
  assert.equal((await get('inbox')).items[0].seen, true)
})

test("drift Back goes to the task on now when the item's task is gone", async () => {
  await chrome.storage.local.set({ tasks: [task('ml', { sites: ['coursera.org/learn/ml'], start: '09:30' })], inbox: driftOpen('deleted') })
  await counter.act({ action: 'drift', id: 'drift:1', answer: 'back' }, sender)
  assert.deepEqual(opened, ['https://coursera.org/learn/ml'])
})

// Final review fixes.
test('a heads-up says the minutes left when it shows, not when it was made', async () => {
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  await chrome.storage.local.set({ tasks: [task('a', { start: '10:05' }), task('b', { start: '09:30' })] })
  await counter.tick()
  Date.now = () => T0 + 4 * 60_000
  windows = []
  const messages = {}
  chrome.notifications.create = async (id, o) => { messages[id] = o.message }
  await counter.tick()
  const items = (await get('inbox')).items
  assert.equal(items.find((i) => i.kind === 'soon').after, ' in 1 min')
  assert.equal(messages[`soon:a:${TODAY}`], 'A in 1 min')
  assert.equal(items.find((i) => i.kind === 'late').after, ' started 34 min ago')
})

test('a late waiting to show goes once you start on its task', async () => {
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  await chrome.storage.local.set({ tasks: [task('b', { start: '09:30' })] })
  await counter.tick()
  assert.equal((await get('inbox')).items.find((i) => i.kind === 'late')?.seen, false)
  await chrome.storage.local.set({ timer: { taskId: 'b', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 } })
  await counter.tick()
  const late = (await get('inbox')).items.find((i) => i.kind === 'late')
  assert.equal(late.seen, true)
  assert.equal(late.shownAt, undefined, 'never shown')
})

test('turning a reminder off takes away what it already opened', async () => {
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  const off = { ...reviewNow, driftMin: 0, remindReview: false, remindBlocks: false, remindNotices: false }
  await chrome.storage.local.set({
    settings: off,
    tasks: [task('a', { start: '08:00' }), task('b', { start: '10:04' })],
    inbox: { items: [
      driftOpen('a').items[0],
      { id: `review:${TODAY}`, kind: 'review', day: TODAY, at: T0 - 1000, open: true, before: '', strong: "Day's ending", after: '. 2 open', seen: false },
      { id: `soon:b:${TODAY}`, kind: 'soon', day: TODAY, at: T0 - 1000, before: '', strong: 'B', after: ' in 5 min', taskId: 'b', until: T0 + 240_000, data: { start: '10:04' }, seen: false },
      { id: `deadline:b:${TODAY}`, kind: 'deadline', day: TODAY, at: T0 - 1000, before: '', strong: 'B', after: ' due today', taskId: 'b', seen: false },
    ], lastInterrupt: 0 },
  })
  await counter.tick()
  const items = (await get('inbox')).items
  const by = (k) => items.find((i) => i.kind === k)
  assert.deepEqual([by('drift').open, by('drift').answer], [false, 'off'])
  assert.deepEqual([by('review').open, by('review').answer], [false, 'off'])
  assert.equal(by('soon').seen, true)
  assert.equal(by('deadline').seen, true)
})

test("the review doesn't go to Windows after you've seen it on the dashboard", async () => {
  windows = [{ focused: true, state: 'normal', tabs: [] }]
  await chrome.storage.local.set({ settings: reviewNow, tasks: [task('a', { start: '08:00' })] })
  await counter.tick()
  await chrome.storage.local.set({ ritual: { reviewSeen: TODAY } })
  windows = []
  await counter.tick()
  assert.ok(!sent.includes(`review:${TODAY}`))
  assert.equal((await get('inbox')).items.find((i) => i.kind === 'review').seen, true)
})

test("time on LivingOS's own pages doesn't count as off your tasks", async () => {
  chrome.runtime.getURL = (p) => `chrome-extension://lvos/${p}`
  const on = (url) => [{ focused: true, state: 'normal', tabs: [{ id: 2, active: true, url }] }]
  await chrome.storage.local.set({
    settings: { ...DEFAULT_SETTINGS, setupDone: true },
    tasks: [task('essay', { start: '09:30' })],
    driftClock: { day: TODAY, at: T0 - 30_000, lastUse: T0 - 30_000, offMs: 600_000, quietUntil: 0, notToday: false },
  })
  windows = on('chrome-extension://lvos/newtab.html#/plan')
  await counter.tick()
  assert.equal((await get('driftClock')).offMs, 600_000, 'planning holds the stretch')
  windows = on('chrome://settings/')
  Date.now = () => T0 + 30_000
  await counter.tick()
  assert.equal((await get('driftClock')).offMs, 630_000, "Chrome's own pages still count")
})

test('a fullscreen page holds a heads-up until it leaves fullscreen', async () => {
  const url = 'https://news.example.com/'
  windows = [{ id: 1, focused: true, state: 'normal', tabs: [{ id: 1, active: true, url, audible: false }] }]
  await chrome.storage.local.set({ settings: { ...DEFAULT_SETTINGS, setupDone: true }, tasks: [task('a', { start: '10:04' })] })
  const beat = (full) => counter.beat({ type: 'engage', visible: true, input: Date.now(), playing: false, playingSince: 0, url, full }, { tab: { id: 1, url }, frameId: 0 })
  await beat(true)
  let soon = (await get('inbox')).items.find((i) => i.kind === 'soon')
  assert.deepEqual([soon.shownAt, soon.seen], [undefined, false], 'waits while fullscreen')
  await beat(false)
  soon = (await get('inbox')).items.find((i) => i.kind === 'soon')
  assert.deepEqual([soon.shownAt, soon.seen], [T0, true], 'shows once out of it')
})

test("a page our script can't run on holds a heads-up", async () => {
  // The Web Store or a PDF: the tab is in front, but nothing reports from it.
  windows = [{ id: 1, focused: true, state: 'normal', tabs: [{ id: 1, active: true, url: 'https://chromewebstore.google.com/', audible: false }] }]
  await chrome.storage.local.set({ settings: { ...DEFAULT_SETTINGS, setupDone: true }, tasks: [task('a', { start: '10:04' })] })
  await counter.tick()
  const soon = (await get('inbox')).items.find((i) => i.kind === 'soon')
  assert.deepEqual([soon.shownAt, soon.seen], [undefined, false])
})

test('Start 2 minutes at the gate starts the timer, counts the start and sets the 2-minute check', async () => {
  await chrome.storage.local.set({ tasks: [task('essay', { start: '09:30' })] })
  await counter.startBegin({ taskId: 'essay' })
  assert.equal((await get('timer'))?.taskId, 'essay')
  assert.deepEqual(await get('startCheck'), { taskId: 'essay', at: T0, day: TODAY })
  assert.equal((await get(`day:${TODAY}`)).gate.starts, 1)
})

test('two minutes after Start, the island asks "Keep going?" once', async () => {
  await chrome.storage.local.set({ tasks: [task('essay', { start: '09:30' })] })
  await counter.startBegin({ taskId: 'essay' })
  Date.now = () => T0 + 119_000
  await counter.tick()
  assert.equal((await get('inbox')).items.some((i) => i.kind === 'start'), false, 'not before 2 minutes')
  Date.now = () => T0 + 120_000
  await counter.tick()
  await counter.tick()
  const asks = (await get('inbox')).items.filter((i) => i.kind === 'start')
  assert.equal(asks.length, 1)
  assert.deepEqual(
    [asks[0].id, asks[0].open, asks[0].taskId, asks[0].before, asks[0].strong, asks[0].after],
    [`start:${T0 + 120_000}`, true, 'essay', '2 minutes in. ', 'Keep going?', ''],
  )
  assert.equal(await get('startCheck'), undefined)
})

test('a start check from yesterday never asks', async () => {
  await chrome.storage.local.set({ tasks: [task('essay')], startCheck: { taskId: 'essay', at: T0 - 86_400_000, day: dayKey(T0 - 86_400_000) } })
  await counter.tick()
  assert.equal(((await get('inbox'))?.items ?? []).some((i) => i.kind === 'start'), false)
  assert.equal(await get('startCheck'), undefined)
})

const startOpen = () => ({
  items: [{ id: 'start:1', kind: 'start', day: TODAY, at: T0 - 1000, open: true, taskId: 'essay', before: '2 minutes in. ', strong: 'Keep going?', after: '', seen: true, shownAt: T0 - 1000 }],
  lastInterrupt: 0,
})
const running = { taskId: 'essay', startedAt: T0 - 120_000, accMs: 0, runningSince: T0 - 120_000, lastSeen: T0 - 1000 }

test('"Take a break" closes the ask and stops the timer', async () => {
  await chrome.storage.local.set({ tasks: [task('essay')], inbox: startOpen(), timer: running })
  await counter.act({ action: 'start', id: 'start:1', answer: 'no' }, sender)
  const item = (await get('inbox')).items[0]
  assert.deepEqual([item.open, item.answer], [false, 'no'])
  assert.equal(await get('timer'), null)
})

test('"Keep going" closes the ask and leaves the timer running', async () => {
  await chrome.storage.local.set({ tasks: [task('essay')], inbox: startOpen(), timer: running })
  await counter.act({ action: 'start', id: 'start:1', answer: 'yes' }, sender)
  const item = (await get('inbox')).items[0]
  assert.deepEqual([item.open, item.answer], [false, 'yes'])
  assert.equal((await get('timer'))?.taskId, 'essay')
})
