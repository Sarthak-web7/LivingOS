// The evening review: when it opens, what it asks about, where Tomorrow puts a task. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canTomorrow, daySummary, reviewOpen, reviewOpensAt, reviewTasks, tomorrowSlot } from './review.js'
import { DEFAULT_SETTINGS } from './settings.js'
import { emptyDay } from './store.js'

const at = (h, m) => new Date(2026, 11, 22, h, m).getTime()
const settings = { ...DEFAULT_SETTINGS, setupDone: true }
const task = (id, f) => ({ id, title: id.toUpperCase(), day: '2026-12-22', done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, color: null, ...f })

test('review opens 30 min before the day ends', () => {
  assert.equal(reviewOpensAt({ ...settings, dayEnd: '22:00' }), 1290)
  assert.equal(reviewOpen({ ...settings, dayEnd: '22:00' }, at(21, 29)), false)
  assert.equal(reviewOpen({ ...settings, dayEnd: '22:00' }, at(21, 30)), true)
})

test('night owl: Day ends after midnight', () => {
  const owl = { ...settings, dayStart: '08:00', dayEnd: '00:30' }
  assert.equal(reviewOpensAt(owl), 1410)
  assert.equal(reviewOpen(owl, at(10, 0)), false)
  assert.equal(reviewOpen(owl, at(23, 30)), true)
})

test('never before the day starts', () => {
  assert.equal(reviewOpensAt({ ...settings, dayStart: '08:00', dayEnd: '08:15' }), 480)
})

test("only today's open tasks", () => {
  const tasks = [
    task('b', { start: '14:00' }),
    task('a', { start: '09:00' }),
    task('done', { done: true, doneAt: at(9, 0) }),
    task('old', { day: '2026-12-21', start: '09:00' }),
    task('next', { day: '2026-12-23', start: '09:00' }),
    task('untimed'),
  ]
  assert.deepEqual(reviewTasks(tasks, '2026-12-22').map((t) => t.id), ['a', 'b'])
})

test('tomorrow keeps the time when free, else the first free slot', () => {
  const busy = task('busy', { day: '2026-12-23', start: '10:00', estimate: 60 })
  const at9 = task('x', { start: '09:00', estimate: 60 })
  assert.deepEqual(tomorrowSlot(at9, [busy, at9], '2026-12-22', settings), { day: '2026-12-23', start: '09:00' })
  const at1030 = task('x', { start: '10:30', estimate: 60 })
  assert.deepEqual(tomorrowSlot(at1030, [busy, at1030], '2026-12-22', settings), { day: '2026-12-23', start: '11:00' })
  const evening = task('eve', { day: '2026-12-23', start: '22:00', estimate: 120 })
  const late = task('x', { start: '22:30', estimate: 60 })
  assert.deepEqual(tomorrowSlot(late, [evening, late], '2026-12-22', settings), { day: '2026-12-23', start: '08:00' }, 'no room before midnight: from the day start')
})

test('a repeated session has no Tomorrow', () => {
  assert.equal(canTomorrow({ series: 's' }), false)
  assert.equal(canTomorrow({ series: null }), true)
})

test('day summary', () => {
  const tasks = [task('a', { title: 'Lecture', color: 'blue', start: '09:00' }), task('b', { done: true, doneAt: at(12, 0) }), task('untimed')]
  const day = { ...emptyDay(), tasks: { a: 4800, b: 3300, gone: 99 }, segs: [[0, 4800, 'f'], [5000, 7520, 'd'], [8000, 11300, 'm']] }
  const items = [
    { id: 'drift:1', kind: 'drift', day: '2026-12-22', open: false, answer: 'break', data: { offMin: 45 } },
    { id: 'drift:2', kind: 'drift', day: '2026-12-22', open: true, data: { offMin: 30 } },
    { id: 'drift:0', kind: 'drift', day: '2026-12-21', open: false, answer: 'came-up', data: { offMin: 60 } },
  ]
  const s = daySummary({ day, tasks, settings, today: '2026-12-22', items })
  assert.deepEqual(s.top.map((t) => t.id), ['a', 'b'])
  assert.deepEqual(s.top[0], { id: 'a', title: 'Lecture', color: 'blue', seconds: 4800 })
  assert.deepEqual([s.done, s.planned], [1, 2])
  assert.deepEqual(s.off, [{ minutes: 45, answer: 'break' }])
  assert.deepEqual([s.productiveSec, s.distractedSec, s.budgetMin], [8100, 2520, 60])
})
