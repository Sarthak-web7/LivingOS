// Notifications: the inbox list, what's due, the drift clock, what a page shows. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addItems, answerDrift, badgeCount, badgeText, closeItem, driftDue, driftItem, driftStep, dueNotices, emptyClock,
  emptyInbox, expireNotes, markSeen, onTaskNow, present, prune,
} from './notices.js'
import { emptyTrack } from './productive.js'
import { DEFAULT_SETTINGS } from './settings.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const at = (h, m) => new Date(2026, 11, 22, h, m).getTime()
const task = (id, f) => ({ id, title: id.toUpperCase(), day: '2026-12-22', done: false, order: 0, sites: [], helpers: [], start: null, estimate: null, color: null, ...f })
const settings = { ...DEFAULT_SETTINGS, setupDone: true }
const due = (c = {}) => dueNotices({
  tasks: [], settings, due: { plan: false, tally: false }, now: T0, today: '2026-12-22', nowMin: 600,
  lastWorked: {}, activeId: null, timerTaskId: null, distractedSec: 0, ...c,
})
const kinds = (items, kind) => items.filter((i) => i.kind === kind)
const line = (i) => [i.before, i.strong, i.after]

test('addItems adds new ids once, unseen', () => {
  const a = addItems(emptyInbox(), [{ id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22' }])
  assert.equal(a.items.length, 1)
  assert.equal(a.items[0].seen, false)
  const b = addItems(a, [{ id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22' }])
  assert.equal(b, a, 'same object when nothing new')
})

test('prune keeps 7 days', () => {
  const inbox = { items: [{ id: 'x', day: '2026-12-15' }, { id: 'y', day: '2026-12-14' }], lastInterrupt: 0 }
  assert.deepEqual(prune(inbox, '2026-12-22').items.map((i) => i.id), ['x'])
  const kept = { items: [{ id: 'x', day: '2026-12-22' }], lastInterrupt: 0 }
  assert.equal(prune(kept, '2026-12-22'), kept, 'same object when nothing dropped')
})

test('badge counts open asks, unseen items and Done?', () => {
  const inbox = { items: [
    { id: 'd', kind: 'drift', day: '2026-12-22', open: true, seen: true },
    { id: 's', kind: 'soon', day: '2026-12-22', seen: false },
    { id: 'old', kind: 'drift', day: '2026-12-21', open: true, seen: true },
    { id: 'b', kind: 'budget', day: '2026-12-22', seen: true },
  ], lastInterrupt: 0 }
  assert.equal(badgeCount(inbox, { open: { taskId: 't' } }, '2026-12-22'), 3)
  assert.equal(badgeText(0), '')
  assert.equal(badgeText(7), '7')
  assert.equal(badgeText(12), '9+')
})

test('an unseen open ask counts once', () => {
  const inbox = { items: [{ id: 'd', kind: 'drift', day: '2026-12-22', open: true, seen: false }], lastInterrupt: 0 }
  assert.equal(badgeCount(inbox, null, '2026-12-22'), 1)
})

test('closeItem answers and marks seen', () => {
  const inbox = { items: [{ id: 'd', kind: 'drift', open: true, seen: false }], lastInterrupt: 0 }
  const i = closeItem(inbox, 'd', 'break', T0).items[0]
  assert.deepEqual([i.open, i.answer, i.answeredAt, i.seen], [false, 'break', T0, true])
})

test('markSeen marks the ids given, or everything', () => {
  const inbox = { items: [{ id: 'a', seen: false }, { id: 'b', seen: false }], lastInterrupt: 0 }
  assert.deepEqual(markSeen(inbox, ['a']).items.map((i) => i.seen), [true, false])
  assert.deepEqual(markSeen(inbox).items.map((i) => i.seen), [true, true])
})

test('soon fires from 5 min before the start, once per block', () => {
  const items = kinds(due({ tasks: [task('a', { start: '10:05', estimate: 30 })] }), 'soon')
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'soon:a:2026-12-22')
  assert.deepEqual(line(items[0]), ['', 'A', ' in 5 min'])
  assert.equal(items[0].until, at(10, 5))
  assert.deepEqual(items[0].data, { start: '10:05' })
  assert.equal(items[0].taskId, 'a')
  assert.equal(kinds(due({ tasks: [task('a', { start: '10:06' })] }), 'soon').length, 0)
  assert.equal(kinds(due({ tasks: [task('a', { start: '10:00' })] }), 'soon').length, 0)
  assert.equal(kinds(due({ tasks: [task('a', { start: '10:05', done: true })] }), 'soon').length, 0)
})

test("late fires 10 min in when the task wasn't touched", () => {
  const a = task('a', { start: '09:50', estimate: 60 })
  const items = kinds(due({ tasks: [a] }), 'late')
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'late:a:2026-12-22')
  assert.deepEqual(line(items[0]), ['', 'A', ' started 10 min ago'])
  assert.equal(items[0].until, at(10, 50))
  assert.equal(kinds(due({ tasks: [a], activeId: 'a' }), 'late').length, 0)
  assert.equal(kinds(due({ tasks: [a], timerTaskId: 'a' }), 'late').length, 0)
  assert.equal(kinds(due({ tasks: [a], lastWorked: { a: at(9, 55) } }), 'late').length, 0)
  assert.equal(kinds(due({ tasks: [a], settings: { ...settings, remindBlocks: false } }), 'late').length, 0)
  assert.equal(kinds(due({ tasks: [task('a', { start: '09:55', estimate: 60 })] }), 'late').length, 0, 'only 5 min in')
})

test('the limit: a warning at 80%, one with 5 minutes left, then reached, at any hour', () => {
  const at80 = due({ distractedSec: 2880 })
  assert.deepEqual(at80.map((i) => [i.id, i.kind]), [['limit80:2026-12-22', 'limit']])
  assert.deepEqual(line(at80[0]), ['', '12m left', " of today's 1h"])
  assert.deepEqual(due({ distractedSec: 3300 }).map((i) => [i.id, i.strong]), [['limitlast:2026-12-22', '5m left']])
  const at100 = due({ distractedSec: 3600 })
  assert.deepEqual(at100.map((i) => [i.id, i.kind]), [['limit100:2026-12-22', 'budget']])
  assert.equal(due({ distractedSec: 3600, now: at(23, 0), nowMin: 1380 }).length, 1)
  assert.equal(due({ distractedSec: 3600, settings: { ...settings, remindNotices: false } }).length, 0)
  assert.deepEqual(due({ distractedSec: 550, settings: { ...settings, budgetMin: 10 } }).map((i) => i.id), ['limit80:2026-12-22'], 'a short limit warns once')
})

test('a limit warning shows even while a video plays and right after another interruption', () => {
  const now = at(10, 0)
  const inbox = { items: due({ distractedSec: 2880, now }).map((i) => ({ ...i, seen: false })), lastInterrupt: now - 1000 }
  assert.equal(present(inbox, { now, today: '2026-12-22', playing: true }).note?.kind, 'limit')
})

test('deadlines due today or tomorrow, from day start', () => {
  const items = due({ tasks: [task('a', { due: '2026-12-23' }), task('b', { due: '2026-12-22' }), task('c', { due: '2026-12-25' })] })
  assert.deepEqual(items.map((i) => [i.id, i.after]), [['deadline:b:2026-12-22', ' due today'], ['deadline:a:2026-12-22', ' due tomorrow']])
  assert.equal(due({ tasks: [task('a', { due: '2026-12-23' })], now: at(7, 0), nowMin: 420 }).length, 0)
})

test('plan and tally follow ritualDue', () => {
  const plan = due({ due: { plan: true, tally: false } })
  assert.deepEqual(plan.map((i) => i.id), ['plan:2026-12-22'])
  assert.deepEqual(line(plan[0]), ['', 'Plan your day', ''])
  assert.equal(plan[0].until, at(20, 0))
  const placing = due({ due: { plan: true, tally: false }, tasks: [task('a', { day: '2026-12-21', start: '09:00' })] })
  assert.equal(placing[0].after, '. 1 to place')
  const tally = due({ due: { plan: false, tally: true }, tasks: [task('a', { due: '2026-12-30', day: '2026-12-22' })] })
  assert.deepEqual(kinds(tally, 'tally').map(line), [['', 'Cross out today', '. 1 to mark']])
  assert.equal(kinds(tally, 'tally')[0].until, new Date(2026, 11, 23).getTime())
})

test('expireNotes drops notes whose task moved, went or is done', () => {
  const item = { id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22', taskId: 'a', until: at(10, 5), data: { start: '10:05' }, seen: false }
  const inbox = { items: [item], lastInterrupt: 0 }
  const a = task('a', { start: '10:05' })
  const run = (tasks, now = T0, d = { plan: false, tally: false }) => expireNotes(inbox, { now, tasks, due: d })
  assert.equal(run([a]), inbox, 'untouched: same object')
  assert.equal(run([{ ...a, start: '11:00' }]).items[0].seen, true, 'moved')
  assert.equal(run([{ ...a, done: true }]).items[0].seen, true, 'done')
  assert.equal(run([]).items[0].seen, true, 'gone')
  assert.equal(run([a], at(10, 5)).items[0].seen, true, 'past its time')
  assert.equal(run([]).items[0].shownAt, undefined, 'never marked shown')
})

test('expireNotes drops plan once it is no longer due, and leaves asks alone', () => {
  const inbox = { items: [
    { id: 'plan:2026-12-22', kind: 'plan', day: '2026-12-22', until: at(20, 0), seen: false },
    { id: 'drift:1', kind: 'drift', day: '2026-12-22', open: true, seen: false },
  ], lastInterrupt: 0 }
  const out = expireNotes(inbox, { now: T0, tasks: [], due: { plan: false, tally: false } })
  assert.deepEqual(out.items.map((i) => i.seen), [true, false])
  assert.equal(expireNotes(inbox, { now: T0, tasks: [], due: { plan: true, tally: false } }), inbox)
})

const MIN = 60_000
const CAP_MS = 600_000
const steps = (clock, n, ms, f = {}) => {
  let c = clock
  for (let i = 1; i <= n; i++) c = driftStep(c, { now: clock.at + i * ms, today: '2026-12-22', onTask: false, using: true, paused: false, ...f })
  return c
}

test('a stretch off tasks grows only while Chrome is in use', () => {
  const c = steps(emptyClock(T0, '2026-12-22'), 30, MIN)
  assert.equal(c.offMs, 1_800_000)
  assert.equal(c.at, T0 + 30 * MIN)
  const back = driftStep(c, { now: c.at + 30_000, today: '2026-12-22', onTask: true, using: true, paused: false })
  assert.equal(back.offMs, 0)
})

test('a gap under 20 minutes counts at most 90 s', () => {
  const c = driftStep(emptyClock(T0, '2026-12-22'), { now: T0 + 10 * 60_000, today: '2026-12-22', onTask: false, using: true, paused: false })
  assert.equal(c.offMs, 90_000)
})

test('20 minutes away from Chrome resets the stretch', () => {
  const c = steps(emptyClock(T0, '2026-12-22'), 40, MIN)
  const away = (gap) => driftStep(c, { now: c.at + gap, today: '2026-12-22', onTask: false, using: false, paused: false })
  assert.equal(away(21 * MIN).offMs, 0)
  assert.equal(away(19 * MIN).offMs, c.offMs)
})

test("paused counting doesn't add", () => {
  const c = steps(emptyClock(T0, '2026-12-22'), 10, MIN)
  const p = driftStep(c, { now: c.at + MIN, today: '2026-12-22', onTask: false, using: true, paused: true })
  assert.equal(p.offMs, c.offMs)
  assert.equal(p.at, c.at + MIN)
})

test('a new day starts fresh', () => {
  const old = { ...emptyClock(T0 - 86400_000, '2026-12-21'), notToday: true, offMs: 999 }
  const c = driftStep(old, { now: T0, today: '2026-12-22', onTask: false, using: true, paused: false })
  assert.deepEqual([c.day, c.notToday, c.offMs], ['2026-12-22', false, 0])
})

test('driftDue at 45 min, inside the day, with an open task', () => {
  const tasks = [task('a', { start: '09:00' })]
  const clock = { ...emptyClock(T0, '2026-12-22'), offMs: 45 * MIN }
  const d = (f = {}, c = clock) => driftDue(c, { settings, island: true, now: T0, nowMin: 600, tasks, today: '2026-12-22', openDrift: false, ...f })
  assert.equal(d(), true)
  assert.equal(d({}, { ...clock, offMs: 44 * MIN }), false)
  assert.equal(d({ settings: { ...settings, driftMin: 0 } }), false)
  assert.equal(d({ nowMin: 1380, now: at(23, 0) }), false)
  assert.equal(d({ tasks: [task('a', { done: true, doneAt: T0 })] }), false)
  assert.equal(d({ tasks: [task('a')] }), false, 'only untimed ones left')
  assert.equal(d({ openDrift: true }), false)
  assert.equal(d({ island: false }), false)
  assert.equal(d({}, { ...clock, quietUntil: T0 + 1 }), false)
  assert.equal(d({}, { ...clock, notToday: true }), false)
})

test('the drift item names the stretch and the task to go back to', () => {
  const clock = { ...emptyClock(T0, '2026-12-22'), offMs: 45 * MIN }
  const i = driftItem(clock, { now: T0, today: '2026-12-22', tasks: [task('a', { start: '09:30', estimate: 60 })], timer: null, nowMin: 600 })
  assert.deepEqual([i.id, i.kind, i.day, i.at, i.open, i.taskId], [`drift:${T0}`, 'drift', '2026-12-22', T0, true, 'a'])
  assert.deepEqual(line(i), ['', '45m', ' off your tasks'])
  assert.deepEqual(i.data, { offMin: 45 })
})

test('answers', () => {
  const clock = { ...emptyClock(T0, '2026-12-22'), offMs: 45 * MIN }
  const brk = answerDrift(clock, 'break', T0)
  assert.deepEqual([brk.offMs, brk.quietUntil], [0, T0 + 1_800_000])
  const nt = answerDrift(clock, 'not-today', T0)
  assert.deepEqual([nt.offMs, nt.notToday], [0, true])
  for (const a of ['came-up', 'back', 'went-back', 'dismiss']) {
    const c = answerDrift(clock, a, T0)
    assert.deepEqual([c.offMs, c.quietUntil, c.notToday], [0, 0, false], a)
  }
})

test('onTaskNow', () => {
  const ML = task('ml', { sites: ['coursera.org/learn/ml'], start: '09:30', estimate: 90 })
  const ctx = { now: T0, today: '2026-12-22', nowMin: 600, tasks: [ML], sites: ['youtube.com'], lastWorked: {} }
  const obs = (url) => ({ page: { tabId: 1, url }, active: true, idle: 'active' })
  const tr = (f = {}) => ({ ...emptyTrack(T0, '2026-12-22'), ...f })
  const LECTURE = 'https://www.coursera.org/learn/ml/lecture/3'
  const NEWS = 'https://news.example.com/'
  assert.equal(onTaskNow(tr(), { taskId: 'ml', runningSince: T0 - MIN }, obs(NEWS), ctx), true, 'timer')
  assert.equal(onTaskNow(tr(), null, obs(LECTURE), ctx), true, 'task site')
  assert.equal(onTaskNow(tr({ hop: { taskId: 'ml', start: T0 - 3 * MIN, held: [] } }), null, obs(NEWS), ctx), true, 'hop 3 min')
  assert.equal(onTaskNow(tr({ hop: { taskId: 'ml', start: T0 - 8 * MIN, held: [] } }), null, obs(NEWS), ctx), false, 'hop 8 min')
  assert.equal(onTaskNow(tr({ paused: { at: T0 - MIN, quiet: false } }), null, obs(LECTURE), ctx), false, 'paused')
  assert.equal(onTaskNow(tr(), null, obs(NEWS), ctx), false, 'news')
  assert.equal(onTaskNow(tr(), null, { page: null, active: false, idle: 'idle' }, ctx), false, 'nothing')
})

const item = (id, kind, f = {}) => ({ id, kind, day: '2026-12-22', at: T0 - 1000, before: '', strong: id, after: '', seen: false, ...f })
const box = (items, lastInterrupt = 0) => ({ items, lastInterrupt })
const show = (inbox, f = {}) => present(inbox, { now: T0, today: '2026-12-22', playing: false, ...f })

test('a fresh note shows, then folds after 8 s', () => {
  const late = item('late:a:2026-12-22', 'late')
  const first = show(box([late]))
  assert.equal(first.note.id, late.id)
  assert.deepEqual(first.shown, [late.id])
  assert.equal(first.interrupt, true)
  assert.equal(first.ask, null)
  const shownBox = box([{ ...late, shownAt: T0, seen: true }], T0)
  const held = show(shownBox, { now: T0 + 7999 })
  assert.equal(held.note.id, late.id)
  assert.deepEqual([held.shown, held.interrupt], [[], false])
  assert.equal(show(shownBox, { now: T0 + 8000 }).note, null)
})

test('the cap holds a second interruption for 10 minutes; soon skips it', () => {
  assert.equal(show(box([item('late:a', 'late')], T0 - 60_000)).note, null)
  const soon = show(box([item('soon:a', 'soon')], T0 - 60_000))
  assert.equal(soon.note.id, 'soon:a')
  assert.deepEqual([soon.shown, soon.interrupt], [['soon:a'], false])
  assert.equal(show(box([item('late:a', 'late')], T0 - CAP_MS)).note.id, 'late:a', 'after 10 minutes')
})

test('a playing video holds asks and notes, not soon', () => {
  const held = show(box([item('drift:1', 'drift', { open: true }), item('tally:2026-12-22', 'tally')]), { playing: true })
  assert.deepEqual([held.ask, held.note], [null, null])
  assert.equal(show(box([item('soon:a', 'soon')]), { playing: true }).note.id, 'soon:a')
  const already = show(box([item('drift:1', 'drift', { open: true, shownAt: T0 - MIN, seen: true })]), { playing: true })
  assert.equal(already.ask.id, 'drift:1', 'an ask already shown stays')
})

test('review comes before drift; Later hides it', () => {
  const drift = item('drift:1', 'drift', { open: true })
  const review = item('review:2026-12-22', 'review', { open: true })
  assert.equal(show(box([drift, review])).ask.id, review.id)
  assert.equal(show(box([drift, { ...review, laterUntil: T0 + 1 }])).ask.id, drift.id)
  assert.equal(show(box([drift, { ...review, laterUntil: T0 }])).ask.id, review.id, 'Later is over')
})

test('an ask shown for the first time uses the cap up', () => {
  const out = show(box([item('drift:1', 'drift', { open: true }), item('late:a', 'late')]))
  assert.equal(out.ask.id, 'drift:1')
  assert.equal(out.note, null)
  assert.deepEqual([out.shown, out.interrupt], [['drift:1'], true])
})

test('earlier days never present', () => {
  const out = show(box([item('drift:1', 'drift', { open: true, day: '2026-12-21', shownAt: T0 - 86400_000 }), item('soon:x', 'soon', { day: '2026-12-21' })]))
  assert.deepEqual([out.ask, out.note], [null, null])
})

test('two blocks at the same minute', () => {
  const a = item('soon:a', 'soon', { at: T0 - 1000 })
  const b = item('soon:b', 'soon', { at: T0 - 1000 })
  assert.equal(show(box([a, b])).note.id, 'soon:b')
  assert.equal(show(box([a, { ...b, shownAt: T0 - 9000, seen: true }])).note.id, 'soon:a')
  assert.equal(show(box([a, { ...b, shownAt: T0 - 3000, seen: true }])).note.id, 'soon:b', 'b keeps its 8 s')
})

test('a block about to start goes before a plain heads-up', () => {
  const plan = item('plan:2026-12-22', 'plan', { at: T0 - 1000 })
  const soon = item('soon:a', 'soon', { at: T0 - 1000 })
  assert.equal(show(box([soon, plan])).note.id, 'soon:a')
  assert.equal(show(box([{ ...soon, shownAt: T0 - 9000, seen: true }, plan])).note.id, 'plan:2026-12-22', 'then the plain one')
})

test('minutes in the line are whole: the worker counts minutes with seconds in them', () => {
  const soon = kinds(due({ tasks: [task('a', { start: '10:04' })], nowMin: 600.16 }), 'soon')[0]
  assert.equal(soon.after, ' in 4 min')
  const late = kinds(due({ tasks: [task('a', { start: '09:50', estimate: 60 })], nowMin: 600.9 }), 'late')[0]
  assert.equal(late.after, ' started 10 min ago')
})

// Final review fixes.
test('Chrome closed or asleep for 20 minutes starts the stretch over, even when the next tick is in use', () => {
  const c = { ...emptyClock(T0, '2026-12-22'), offMs: 40 * MIN }
  const back = driftStep(c, { now: T0 + 180 * MIN, today: '2026-12-22', onTask: false, using: true, paused: false })
  assert.equal(back.offMs, 0, 'the 3 hours away are not off your tasks')
  assert.equal(back.lastUse, T0 + 180 * MIN)
  const next = driftStep(back, { now: back.at + 30_000, today: '2026-12-22', onTask: false, using: true, paused: false })
  assert.equal(next.offMs, 30_000, 'counting starts again from there')
})

test('expireNotes drops a heads-up whose block moved to another day at the same time', () => {
  const soon = { id: 'soon:a:2026-12-22', kind: 'soon', day: '2026-12-22', taskId: 'a', until: at(10, 5), data: { start: '10:05' }, seen: false }
  const inbox = { items: [soon], lastInterrupt: 0 }
  const moved = task('a', { start: '10:05', day: '2026-12-23' })
  assert.equal(expireNotes(inbox, { now: T0, tasks: [moved], due: { plan: false, tally: false } }).items[0].seen, true)
})

test("expireNotes drops a late once you're on its task", () => {
  const late = { id: 'late:a:2026-12-22', kind: 'late', day: '2026-12-22', taskId: 'a', until: at(11, 0), data: { start: '09:30' }, seen: false }
  const inbox = { items: [late], lastInterrupt: 0 }
  const a = task('a', { start: '09:30', estimate: 90 })
  const run = (f) => expireNotes(inbox, { now: T0, tasks: [a], due: { plan: false, tally: false }, ...f })
  assert.equal(run({}), inbox, 'untouched: same object')
  assert.equal(run({ activeId: 'a' }).items[0].seen, true, 'on its site')
  assert.equal(run({ timerTaskId: 'a' }).items[0].seen, true, 'on its timer')
  assert.equal(run({ lastWorked: { a: at(9, 45) } }).items[0].seen, true, 'worked on since it started')
  assert.equal(run({ lastWorked: { a: at(9, 0) } }), inbox, 'worked on before the block only')
})

test('"Keep going?" after Start 2 minutes shows at once: no cap, no waiting for the video', () => {
  const start = item('start:1', 'start', { open: true, taskId: 'a' })
  const out = show(box([start], T0 - 60_000), { playing: true })
  assert.equal(out.ask?.id, 'start:1')
  assert.deepEqual(out.shown, ['start:1'])
})

test('"Keep going?" goes before a drift question', () => {
  const drift = item('drift:1', 'drift', { open: true })
  const start = item('start:1', 'start', { open: true, taskId: 'a' })
  assert.equal(show(box([drift, start])).ask.id, 'start:1')
})

test('a block you said you would do later gets no heads-ups, and a waiting one leaves', () => {
  const kept = task('a', { start: '09:45', estimate: 60, later: '2026-12-22 09:45' })
  assert.equal(due({ tasks: [task('a', { start: '09:45', estimate: 60 })] }).length, 1)
  assert.deepEqual(due({ tasks: [kept] }), [])
  const inbox = addItems(emptyInbox(), due({ tasks: [task('a', { start: '09:45', estimate: 60 })] }))
  assert.equal(expireNotes(inbox, { now: T0, tasks: [kept], due: {} }).items[0].seen, true)
})
