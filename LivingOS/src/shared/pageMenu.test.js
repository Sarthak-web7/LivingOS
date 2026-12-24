// Right-click menus around the tasks: the empty page, the search, notifications, the Time page. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NTP_DEFAULTS } from './ntp.js'
import { noticeMenu, pageMenu, searchMenu, sideMenu, statsMenu } from './pageMenu.js'
import { DEFAULT_SETTINGS } from './settings.js'
import { numbersText, siteMenu } from './timeMenu.js'
import { KINDS } from './notices.js'

const ids = (rows) => rows.filter((r) => !r.sep).map((r) => r.id)
const row = (rows, id) => rows.find((r) => r.id === id)
const essay = { id: 'e', title: 'Essay', start: '15:00', sites: ['docs.google.com'] }
const book = { id: 'b', title: 'Book', start: null, sites: [] }
const running = { taskId: 'e', runningSince: 5 }
const page = (more) => pageMenu({ page: 'home', ntp: NTP_DEFAULTS, timer: null, startable: [], undo: null, redo: null, ...more })

test('the empty page: the other pages, not this one, and no dead rows', () => {
  assert.deepEqual(ids(page()), ['new-task', 'plan', 'time', 'wallpaper', 'show', 'customize', 'settings', 'shortcuts'])
  assert.deepEqual(ids(page({ page: 'plan' })), ['new-task', 'home', 'time', 'wallpaper', 'part', 'customize', 'settings', 'shortcuts'])
  assert.ok(page({ startable: [essay], timer: running, undo: 'move' }).every((r) => !r.disabled))
})

test('the timer: tasks to start it for, or Pause and Stop', () => {
  assert.deepEqual(row(page({ startable: [essay, book] }), 'start').items.map((r) => [r.arg, r.keys]), [['e', '15:00'], ['b', 'Untimed']])
  assert.deepEqual(ids(page({ startable: [essay], timer: running })).slice(0, 3), ['new-task', 'pause', 'stop'])
  assert.equal(row(page(), 'start'), undefined)
})

test('Show ticks what the new tab shows', () => {
  const items = row(page({ ntp: { ...NTP_DEFAULTS, plan: false, header: 'clock' } }), 'show').items
  assert.deepEqual(items.filter((r) => r.checked).map((r) => r.arg), ['bookmarks', 'sites', 'deadlines', 'clock'])
})

test('the numbers: Edit only for a timer whose task is still there', () => {
  assert.deepEqual(ids(statsMenu({ timer: null, task: null, startable: [essay] })), ['time', 'settings', 'start', 'hide'])
  assert.deepEqual(ids(statsMenu({ timer: running, task: essay, startable: [] })), ['time', 'settings', 'pause', 'stop', 'edit', 'hide'])
  assert.equal(row(statsMenu({ timer: running, task: null, startable: [] }), 'edit'), undefined)
})

test('the deadlines panel offers the tally while a mark is waiting', () => {
  assert.deepEqual(ids(sideMenu({ waiting: 0 })), ['new-task', 'hide'])
  assert.deepEqual(ids(sideMenu({ waiting: 2 })), ['new-task', 'tally', 'hide'])
})

test('a suggestion: only a recent search can be removed', () => {
  assert.deepEqual(ids(searchMenu({ kind: 'recent', text: 'x' })), ['open', 'open-tab', 'open-window', 'copy', 'forget', 'forget-all'])
  assert.deepEqual(ids(searchMenu({ kind: 'query', text: 'x' })), ['open', 'open-tab', 'open-window', 'copy'])
  assert.equal(row(searchMenu({ kind: 'url', url: 'https://a.b' }), 'copy').label, 'Copy link')
  assert.deepEqual(ids(searchMenu({ kind: 'task', id: 'e' })), ['open', 'edit'])
})

test('a notification can turn off its kind, when it has a switch in Settings', () => {
  for (const kind of Object.keys(KINDS)) {
    const off = row(noticeMenu({ kind, act: null, task: false }), 'off')
    for (const k of Object.keys(off?.patch ?? {})) assert.ok(k in DEFAULT_SETTINGS, k)
    assert.equal(Boolean(off), !['plan', 'tally', 'start'].includes(kind), kind)
  }
  assert.deepEqual(ids(noticeMenu({ kind: 'soon', act: 'Open', task: true })), ['act', 'edit', 'off', 'settings'])
})

test('a site: one on the limit can only be changed in Settings, and adding one asks first', () => {
  const site = (more) => siteMenu({ host: 'docs.google.com', kind: 'n', tasks: [essay, book], used: false, ...more })
  assert.deepEqual(ids(site({ kind: 'd' })), ['open', 'settings', 'copy'])
  assert.deepEqual(ids(site({ kind: 'f' })), ['open', 'count', 'copy'])
  assert.equal(row(site(), 'limit').items.length, 1)
  assert.notEqual(row(site(), 'limit').items[0].label, row(site({ used: true }), 'limit').items[0].label)
  assert.deepEqual(row(site(), 'count').items.map((r) => r.checked), [true, false])
  assert.ok(row(site({ tasks: [] }), 'count').disabled)
})

test('the numbers as text', () => {
  const base = { title: 'Thursday 24 December', focus: 3 * 3600, distracted: 1500, limit: 3600, done: 4, count: 5 }
  assert.equal(numbersText(base), 'Thursday 24 December\nProductive 3h\nDistracted 25m of 1h limit\nTasks done 4 of 5')
  assert.ok(!numbersText({ ...base, count: 0 }).includes('Tasks'))
})
