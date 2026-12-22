// The popup's view: which task the card shows and how, and what the page you're on counts as.
// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nowCard, pageRow, withoutSite, withSite } from './popup.js'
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

test('nothing open today: no card', () => {
  assert.equal(nowCard(state()), null)
})

test('the card follows the timer, then the page, then the block on now', () => {
  const tasks = [task('essay'), task('lab', { start: '15:00', sites: ['coursera.org'] })]
  const url = 'https://www.coursera.org/learn'
  assert.deepEqual([nowCard(state({ tasks })).task.id, nowCard(state({ tasks })).mode], ['essay', 'now'])
  assert.deepEqual([nowCard(state({ tasks, url })).task.id, nowCard(state({ tasks, url })).mode], ['lab', 'counting'])
  const timed = nowCard(state({ tasks, url, timer: timer('essay') }))
  assert.deepEqual([timed.task.id, timed.mode, timed.seconds], ['essay', 'timer', 60])
  assert.equal(nowCard(state({ tasks, timer: timer('essay', false) })).mode, 'timer-paused')
})

test('counting paused on the page shows as paused', () => {
  const s = state({ tasks: [task('lab', { sites: ['coursera.org'] })], url: 'https://coursera.org/', track: { pins: {}, active: null, hop: null, paused: { at: NOW, quiet: false } } })
  assert.equal(nowCard(s).mode, 'paused')
  assert.equal(pageRow(s).paused, true)
})

test('a block later today is next, one already over is missed', () => {
  assert.equal(nowCard(state({ tasks: [task('gym', { start: '18:00' })] })).mode, 'next')
  assert.equal(nowCard(state({ tasks: [task('gym', { start: '08:00' })] })).mode, 'missed')
})

test("an online task opens its site, except when you're on it or the site is distracting", () => {
  const lab = task('lab', { sites: ['coursera.org/learn'] })
  assert.equal(nowCard(state({ tasks: [lab] })).openUrl, 'https://coursera.org/learn')
  assert.equal(nowCard(state({ tasks: [lab], url: 'https://coursera.org/learn/ml' })).openUrl, null)
  assert.equal(nowCard(state({ tasks: [task('v', { sites: ['youtube.com'] })] })).openUrl, null)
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
