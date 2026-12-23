// "Tell LivingOS": what Gemini is sent, reading its answer, and what each action does to the day.
// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chatRequest, liveTurns, readPlan, turnsView, workOut } from './chat.js'
import { saidLater } from './plan.js'
import { DEFAULT_SETTINGS } from './settings.js'
import { emptyDay } from './store.js'
import { newTask, nowAndNext } from './tasks.js'

const TODAY = '2026-12-23' // a Wednesday
const TOMORROW = '2026-12-24'
const task = (id, f = {}) => newTask({ id, title: id, day: TODAY, start: '12:30', estimate: 60, order: 0, ...f })
const ctx = (tasks, f = {}) => ({ tasks, settings: DEFAULT_SETTINGS, today: TODAY, nowMin: 12 * 60 + 40, now: 1, timer: null, day: emptyDay(), ...f })
const act = (does, taskId, f = {}) => ({ do: does, taskId, title: '', untimed: false, day: null, start: null, from: null, minutes: null, ...f })
const answer = (out) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] })

test('later: the next free time, at least an hour on, not the slot it just left', () => {
  const r = workOut([act('later', 'maths')], ctx([task('maths')]))
  assert.deepEqual(r.patches, { maths: { day: TODAY, start: '13:45' } })
  assert.deepEqual(r.before, { maths: { day: TODAY, start: '12:30' } })
  assert.deepEqual(r.lines, ['Moved maths to 13:45.'])
  assert.equal(r.quiet, true)
})

test('later steps over your blocks and Google Calendar, but not over done ones', () => {
  const tasks = [task('maths'), task('chess', { start: '14:00' }), task('gone', { start: '16:00', done: true })]
  const busy = [{ day: TODAY, start: 15 * 60, end: 15 * 60 + 45 }, { day: TODAY, allDay: true }]
  assert.equal(workOut([act('later', 'maths')], ctx(tasks, { busy })).patches.maths.start, '15:45')
})

test('later works for a block already missed, and for one still to come', () => {
  assert.equal(workOut([act('later', 'a')], ctx([task('a', { start: '09:00' })])).patches.a.start, '13:45')
  assert.equal(workOut([act('later', 'a')], ctx([task('a', { start: '17:00' })])).patches.a.start, '18:00', 'after its own time')
  assert.equal(workOut([act('later', 'a')], ctx([task('a', { day: '2026-12-22' })])).patches.a.day, TODAY, 'yesterday’s comes to today')
})

test('later with a hint starts looking from there', () => {
  assert.equal(workOut([act('later', 'maths', { from: '20:00' })], ctx([task('maths')])).patches.maths.start, '20:00')
  assert.equal(workOut([act('later', 'maths', { from: '08:00' })], ctx([task('maths')])).patches.maths.start, '13:45', 'a time gone by is no hint')
})

test('two put off at once do not land on each other', () => {
  const r = workOut([act('later', 'a'), act('later', 'b')], ctx([task('a'), task('b')]))
  assert.deepEqual([r.patches.a.start, r.patches.b.start], ['13:45', '14:45'])
})

test('no room before the day ends: it stays put, marked for later, and it says so', () => {
  const r = workOut([act('later', 'maths')], ctx([task('maths', { estimate: 180 })], { nowMin: 19 * 60 }))
  assert.deepEqual([r.patches, r.quiet], [{ maths: { later: `${TODAY} 12:30` } }, true])
  assert.equal(r.lines[0], 'No free 3h left today, so maths stays where it is, marked for later. Want it tomorrow, or untimed?')
})

test('past the end of the day, the night is still free', () => {
  assert.match(workOut([act('later', 'maths')], ctx([task('maths')], { nowMin: 22 * 60 + 5 })).lines[0], /^No free 1h left today/)
  assert.equal(workOut([act('later', 'maths', { from: '22:30' })], ctx([task('maths')], { nowMin: 22 * 60 + 5 })).patches.maths.start, '22:30')
})

test('keep: the block stays, marked for later until it moves', () => {
  const maths = task('maths')
  const r = workOut([act('keep', 'maths')], ctx([maths]))
  assert.deepEqual(Object.keys(r.patches.maths), ['later'])
  assert.equal(r.quiet, true)
  const kept = { ...maths, ...r.patches.maths }
  assert.equal(saidLater(kept), true)
  assert.equal(saidLater({ ...kept, start: '18:00' }), false)
  assert.equal(saidLater({ ...kept, day: TOMORROW }), false)
  assert.equal(saidLater({ ...kept, done: true }), false)
})

test('a task for later is not what to work on now, unless it is all that is left', () => {
  const kept = { ...task('maths'), later: `${TODAY} 12:30` }
  assert.equal(nowAndNext([kept, task('chess', { start: '18:00' })], null, TODAY, 760).now.id, 'chess')
  assert.equal(nowAndNext([kept], null, TODAY, 760).now.id, 'maths')
})

test('putting off the task on the timer stops the timer', () => {
  const timer = { taskId: 'maths', runningSince: 1 }
  assert.equal(workOut([act('later', 'maths')], ctx([task('maths')], { timer })).timer, 'stop')
  assert.equal(workOut([act('keep', 'maths')], ctx([task('maths')], { timer })).timer, 'stop')
  assert.equal(workOut([act('later', 'chess')], ctx([task('maths'), task('chess')], { timer })).timer, null)
})

test('move: an exact time is taken as said; a day alone keeps its time when that is free', () => {
  const tasks = [task('maths'), task('chess', { day: TOMORROW, start: '12:00' })]
  assert.deepEqual(workOut([act('move', 'maths', { start: '19:00' })], ctx(tasks)).patches.maths, { day: TODAY, start: '19:00' })
  const r = workOut([act('move', 'maths', { day: TOMORROW })], ctx(tasks))
  assert.deepEqual(r.patches.maths, { day: TOMORROW, start: '13:00' })
  assert.equal(r.lines[0], 'Moved maths to tomorrow, 13:00.')
  assert.match(workOut([act('move', 'maths', { start: '09:00' })], ctx(tasks)).lines[0], /already passed/)
  assert.match(workOut([act('move', 'maths', { day: '2026-12-22' })], ctx(tasks)).lines[0], /over/)
})

test('a repeated task stays on its day', () => {
  const r = workOut([act('move', 'a', { day: TOMORROW })], ctx([task('a', { series: 'a' })]))
  assert.deepEqual(r.patches, {})
  assert.match(r.lines[0], /next session is already planned/)
})

test('a locked block that is running holds, whatever the message says', () => {
  const locked = task('maths', { locked: true })
  for (const a of [act('later', 'maths'), act('move', 'maths', { start: '20:00' }), act('length', 'maths', { minutes: 10 })]) {
    const r = workOut([a], ctx([locked], { timer: { taskId: 'maths' } }))
    assert.deepEqual([r.patches, r.quiet, r.timer], [{}, false, null])
    assert.match(r.lines[0], /Locked until 13:30/)
  }
})

test('length, add and done', () => {
  assert.deepEqual(workOut([act('length', 'maths', { minutes: 30 })], ctx([task('maths')])).lines, ['maths is now 30m.'])
  const r = workOut([act('add', null, { title: 'Essay', minutes: 45 })], ctx([task('maths')]))
  assert.deepEqual([r.added[0].title, r.added[0].day, r.added[0].start, r.added[0].estimate], ['Essay', TODAY, '13:30', 45])
  assert.deepEqual(r.lines, ['Added Essay at 13:30.'])
  assert.equal(workOut([act('add', null, { title: 'Essay', day: TOMORROW, start: '17:00' })], ctx([])).lines[0], 'Added Essay for tomorrow, 17:00.')
  const early = workOut([act('done', 'maths')], ctx([task('maths')]))
  assert.deepEqual([early.patches, early.lines[0]], [{}, 'You can mark maths done once its block ends at 13:30.'])
  assert.deepEqual(workOut([act('done', 'maths')], ctx([task('maths', { start: '09:00' })])).patches.maths, { done: true, doneAt: 1 })
  const byTimer = { ...emptyDay(), tasks: { maths: 3600 }, byYou: { maths: 3600 } }
  assert.equal(workOut([act('done', 'maths')], ctx([task('maths')], { day: byTimer })).patches.maths.done, true)
})

test('the timer, and a task it cannot place', () => {
  assert.deepEqual(workOut([act('timer_start', 'maths')], ctx([task('maths')])).timer, { start: 'maths' })
  assert.deepEqual(workOut([act('timer_stop', null)], ctx([])).lines, ['No timer is on.'])
  assert.equal(workOut([act('timer_pause', null)], ctx([], { timer: { taskId: 'x' } })).timer, 'pause')
  assert.deepEqual(workOut([act('later', null)], ctx([task('maths')])).lines, ["I couldn't tell which task you meant."])
})

test('undo has the first value of each field, however often it changed', () => {
  const r = workOut([act('move', 'maths', { start: '15:00' }), act('move', 'maths', { start: '18:00' })], ctx([task('maths')]))
  assert.equal(r.patches.maths.start, '18:00')
  assert.deepEqual(r.before.maths, { day: TODAY, start: '12:30' })
})

test('the request: tasks by short ids with what is on now, the last turns, and no notes or sites', () => {
  const tasks = [task('maths', { title: 'RD Sharma', notes: 'secret note', sites: ['coursera.org'] }), task('far', { day: '2027-02-01' }), task('missed', { day: '2026-12-22' })]
  const { body, refs } = chatRequest({ text: 'later', turns: [{ who: 'me', text: 'hi' }, { who: 'it', text: 'Moved it.', undone: true }], tasks, settings: DEFAULT_SETTINGS, today: TODAY, nowMin: 760 })
  const sent = body.contents[0].parts[0].text
  assert.deepEqual(refs, { t1: 'maths', t2: 'missed' })
  assert.match(sent, /Now: Wednesday 2026-12-23, 12:40\. The day runs 08:00 to 22:00\./)
  assert.match(sent, /t1 \| "RD Sharma" \| Wednesday 2026-12-23 \| 12:30-13:30, 60 minutes \| open, on now/)
  assert.match(sent, /t2 .* missed/)
  assert.match(sent, /App: Moved it\. \(undone\)/)
  assert.ok(!/secret|coursera/.test(JSON.stringify(body)))
})

test('the answer: only known actions, tasks we sent, and fields that read right', () => {
  const refs = { t1: 'maths' }
  const plan = readPlan(answer({ actions: [
    { do: 'move', task: 't1', start: '7:30', day: '2026-02-31', minutes: 9999 },
    { do: 'delete', task: 't1' },
    { do: 'later', task: 'constructor' },
  ], reply: ' ok ' }), refs)
  assert.deepEqual(plan.actions.map((a) => [a.do, a.taskId, a.start, a.day, a.minutes]), [['move', 'maths', '07:30', null, null], ['later', null, null, null, null]])
  assert.equal(plan.reply, 'ok')
  assert.equal(readPlan({ candidates: [{ content: { parts: [{ text: 'no json' }] } }] }, refs), null)
  assert.equal(readPlan({}, refs), null)
})

test('turns fade after half an hour, and only the last change offers Undo', () => {
  const now = 10_000_000
  const all = [{ who: 'me', text: 'old', at: now - 1_800_000 }, { who: 'it', text: 'a', at: now - 5, id: '1', undo: {} }, { who: 'it', text: 'b', at: now, id: '2', undo: {} }]
  assert.deepEqual(turnsView(liveTurns(all, now)).map((t) => [t.text, t.undo]), [['a', false], ['b', true]])
  assert.equal(turnsView([...all, { who: 'it', text: 'No.', at: now }])[2].undo, true, 'an answer that changed nothing leaves it there')
  assert.deepEqual(turnsView([all[1], { ...all[2], undone: true }]).map((t) => t.undo), [false, false])
})

test('untimed: the time comes off, it stays on the list, and Undo has the time', () => {
  const r = workOut([act('untimed', 'maths')], ctx([task('maths')], { timer: { taskId: 'maths' } }))
  assert.deepEqual([r.patches, r.before], [{ maths: { day: TODAY, start: null } }, { maths: { day: TODAY, start: '12:30' } }])
  assert.deepEqual(r.lines, ['maths is untimed now. It stays on your day until you mark it done.', 'Timer stopped.'])
  assert.deepEqual([r.timer, r.quiet], ['stop', true])
  assert.equal(workOut([act('untimed', 'maths')], ctx([task('maths', { day: '2026-12-22' })])).patches.maths.day, TODAY, 'one missed yesterday comes to today')
  const next = workOut([act('untimed', 'maths', { day: TOMORROW })], ctx([task('maths')]))
  assert.deepEqual([next.patches.maths, next.lines[0], next.quiet], [{ day: TOMORROW, start: null }, 'maths is untimed, for tomorrow.', false])
  assert.match(workOut([act('untimed', 'maths')], ctx([task('maths', { locked: true })])).lines[0], /Locked until 13:30/)
  assert.match(workOut([act('untimed', 'maths')], ctx([task('maths', { series: 's' })])).lines[0], /untimed today\. Its other sessions/)
})

test('an untimed task can be done at any hour, and later or keep leave it as it is', () => {
  const any = task('maths', { start: null, day: '2026-12-20' })
  assert.deepEqual(workOut([act('done', 'maths')], ctx([any])).patches.maths, { done: true, doneAt: 1 })
  for (const does of ['later', 'keep', 'untimed']) {
    const r = workOut([act(does, 'maths')], ctx([any]))
    assert.deepEqual([r.patches, r.lines], [{}, ['maths has no set time, so it stays on your day until you mark it done.']], does)
  }
})

test('an untimed task gets a time when you give it one or ask for one, and keeps none on another day', () => {
  const any = task('maths', { start: null })
  const to = (does, f, c) => workOut([act(does, 'maths', f)], ctx([any], c)).patches.maths
  assert.deepEqual(to('move', { start: '19:00' }), { day: TODAY, start: '19:00' })
  assert.deepEqual(to('move', {}), { day: TODAY, start: '13:45' })
  assert.deepEqual(to('move', { day: TODAY }), { day: TODAY, start: '13:45' })
  assert.deepEqual(to('later', { from: '20:00' }), { day: TODAY, start: '20:00' })
  assert.deepEqual(to('move', { day: TOMORROW }), { day: TOMORROW, start: null })
  assert.equal(workOut([act('move', 'maths')], ctx([any], { nowMin: 21 * 60 + 30 })).lines[0], 'No free 1h left today, so maths stays untimed.')
})

test('a new task can be untimed, and "any" as a start means so', () => {
  const r = workOut([act('add', null, { title: 'Essay', untimed: true })], ctx([task('maths')]))
  assert.deepEqual([r.added[0].start, r.added[0].day, r.lines[0]], [null, TODAY, 'Added Essay, untimed. It stays on your day until you mark it done.'])
  const plan = readPlan(answer({ actions: [{ do: 'add', title: 'Essay', start: 'any' }, { do: 'move', task: 't1', start: 'any' }, { do: 'done', task: 't1', start: 'any' }], reply: '' }), { t1: 'maths' })
  assert.deepEqual(plan.actions.map((a) => [a.do, a.untimed, a.start]), [['add', true, null], ['untimed', true, null], ['done', true, null]])
})

test('Gemini hears that a task is untimed, on today even when it is from before', () => {
  const tasks = [task('maths', { start: null, day: '2026-12-20' }), task('next', { start: null, day: TOMORROW })]
  const { body } = chatRequest({ text: 'done', tasks, settings: DEFAULT_SETTINGS, today: TODAY, nowMin: 760 })
  assert.match(body.contents[0].parts[0].text, /t1 \| "maths" \| Wednesday 2026-12-23 \| untimed \| open, on now\n/)
})
