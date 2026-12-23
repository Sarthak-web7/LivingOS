// The popup's view: the next tasks it reminds you of, and what the page you're on counts as.
// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pageRow, reminders, withoutSite, withSite } from './popup.js'
import { DEFAULT_SETTINGS } from './settings.js'
import { emptyDay } from './store.js'
import { newTask } from './tasks.js'

const TODAY = '2026-12-23'
const NOW = new Date(2026, 11, 23, 10, 0).getTime()
const task = (id, f = {}) => newTask({ id, title: id, day: TODAY, start: '09:30', estimate: 60, ...f })
const state = (f = {}) => ({
  tasks: [], timer: null, settings: DEFAULT_SETTINGS, passes: {}, day: emptyDay(), track: null,
  today: TODAY, now: NOW, nowMin: 600, url: 'https://news.example.com/a', ...f,
})
const timer = (taskId, running = true) => ({ taskId, startedAt: NOW - 60_000, accMs: 0, runningSince: running ? NOW - 60_000 : null, lastSeen: NOW })

const ids = (r) => r.rows.map((x) => x.task.id)

test('the next three of today: the one on now, then what is coming, with when', () => {
  const tasks = [task('gym', { start: '18:00' }), task('essay'), task('lab', { start: '11:05' }), task('read', { start: '20:00' }), task('later', { start: '09:00', day: '2026-12-24' })]
  const r = reminders(state({ tasks }))
  assert.deepEqual(ids(r), ['essay', 'lab', 'gym'])
  assert.deepEqual(r.rows.map((x) => x.when), ['30m left', 'in 1h 05m', 'in 8h'])
  assert.deepEqual(r.rows.map((x) => x.at), ['09:30 – 10:30', '11:05 – 12:05', '18:00 – 19:00'])
  assert.deepEqual([r.more, r.missed, r.planned], [1, 0, true])
})

test('a block that is over is counted as missed, not reminded; a done one is neither', () => {
  const r = reminders(state({ tasks: [task('early', { start: '08:00' }), task('done', { done: true, doneAt: NOW }), task('gym', { start: '18:00' })] }))
  assert.deepEqual([ids(r), r.missed, r.more], [['gym'], 1, 0])
})

test('nothing planned and all done are told apart', () => {
  assert.deepEqual(reminders(state()), { rows: [], more: 0, missed: 0, planned: false })
  assert.equal(reminders(state({ tasks: [task('a', { done: true, doneAt: NOW })] })).planned, true)
})

test('the task on the timer comes first, even one that was missed, with its time today', () => {
  const tasks = [task('early', { start: '08:00' }), task('essay')]
  const r = reminders(state({ tasks, timer: timer('early') }))
  assert.deepEqual([ids(r), r.missed], [['early', 'essay'], 0])
  assert.deepEqual(r.rows.map((x) => [x.timer, x.seconds]), [['on', 60], [null, 0]])
  assert.equal(reminders(state({ tasks, timer: timer('early', false) })).rows[0].timer, 'paused')
})

test("an online task opens its site, except when you're on it or the site is distracting", () => {
  const url = (sites, page) => reminders(state({ tasks: [task('lab', { sites })], ...(page ? { url: page } : {}) })).rows[0].openUrl
  assert.equal(url(['coursera.org/learn']), 'https://coursera.org/learn')
  assert.equal(url(['coursera.org/learn'], 'https://coursera.org/learn/ml'), null)
  assert.equal(url(['youtube.com']), null)
  assert.equal(url([]), null)
})

test('counting paused on the page shows as paused', () => {
  const s = state({ tasks: [task('lab', { sites: ['coursera.org'] })], url: 'https://coursera.org/', track: { pins: {}, active: null, hop: null, paused: { at: NOW, quiet: false } } })
  assert.equal(pageRow(s).paused, true)
})

test('a page nothing claims can be counted for a task; a Chrome page has no row', () => {
  assert.deepEqual(pageRow(state()), { kind: 'other', host: 'news.example.com', domain: 'news.example.com', can: 'count' })
  assert.equal(pageRow(state({ url: 'chrome://extensions' })), null)
  assert.equal(pageRow(state({ url: undefined })), null)
})

test('a listed site shows what is left of the limit; YouTube also offers a visit for a task', () => {
  const day = { ...emptyDay(), segs: [[0, 1200, 'd']] }
  const yt = pageRow(state({ day, url: 'https://m.youtube.com/watch?v=1' }))
  assert.deepEqual([yt.kind, yt.domain, yt.leftSec, yt.can], ['limit', 'youtube.com', 2400, 'visit'])
  assert.equal(pageRow(state({ url: 'https://instagram.com/' })).can, null)
})

test('a live pass shows on its site, with its task; an ended one does not', () => {
  const pass = (end) => ({ 'youtube.com': { start: 0, end, minutes: 15, method: 'task', taskId: 'lab' } })
  const s = { tasks: [task('lab')], url: 'https://youtube.com/' }
  const row = pageRow(state({ ...s, passes: pass(NOW + 1000) }))
  assert.deepEqual([row.kind, row.forTask], ['pass', 'lab'])
  assert.equal(pageRow(state({ ...s, passes: pass(NOW - 1) })).kind, 'limit')
})

test('while a timer exists only listed sites have a row', () => {
  const s = { tasks: [task('essay')], timer: timer('essay') }
  assert.equal(pageRow(state(s)), null)
  assert.equal(pageRow(state({ ...s, url: 'https://instagram.com/' })).kind, 'limit')
})

test('counting a site for a repeated task reaches its open sessions, and Undo takes it off them', () => {
  const tasks = [task('a', { series: 'a' }), task('b', { series: 'a', day: '2026-12-24' }), task('c', { series: 'a', done: true }), task('d')]
  const next = withSite(tasks, 'a', 'docs.google.com')
  assert.deepEqual(next.map((t) => t.sites.length), [1, 1, 0, 0])
  assert.deepEqual(withSite(next, 'a', 'docs.google.com').map((t) => t.sites.length), [1, 1, 0, 0])
  assert.deepEqual(withoutSite(next, 'a', 'docs.google.com').map((t) => t.sites.length), [0, 0, 0, 0])
})

test('one you said you would do later comes last and is not missed', () => {
  const kept = task('maths', { start: '08:00', later: `${TODAY} 08:00` })
  const r = reminders(state({ tasks: [kept, task('gym', { start: '18:00' })] }))
  assert.deepEqual([ids(r), r.rows[1].when, r.missed], [['gym', 'maths'], 'Later', 0])
})

test('untimed tasks come after the blocks ahead, from any earlier day, and are never missed', () => {
  const r = reminders(state({ tasks: [task('any', { day: '2026-12-20', start: null }), task('gym', { start: '18:00' })] }))
  assert.deepEqual(r.rows.map((x) => [x.task.id, x.at, x.when]), [['gym', '18:00 – 19:00', 'in 8h'], ['any', 'Untimed', '']])
  assert.equal(r.missed, 0)
})
