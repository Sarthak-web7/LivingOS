// Changing blocks on the Plan page: moving, copying, applying to all, and undo. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyToCopies, clampShift, clearDay, copiesOf, copyMoves, copyToDays, diffStep, duplicate, moveByDays, moveToDay, moveToFree,
  makeUntimed, pasteCopies, pasteMoves, patchEach, patchWork, removeEach, sessionsOf, setDue, shareable, shiftDay, applyStep,
} from './planEdit.js'
import { diffTasks, needsPush, sigOf } from './gcal.js'
import { deadlineTasks, withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-23' // a Wednesday
const THU = '2026-12-24'
const FRI = '2026-12-25'
const at = { today: TODAY, nowMin: 12 * 60, dayStart: '08:00' }
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, start: '14:00', estimate: 60, order: n, createdAt: 0, ...fields })
const find = (tasks, id) => tasks.find((t) => t.id === id)
const when = (t) => `${t.day} ${t.start}`
const newOnes = (r, before) => r.tasks.filter((t) => !before.some((b) => b.id === t.id))
const running = (fields) => task({ start: '11:30', locked: true, ...fields })

// ---------- Several at once ----------

test('patching several changes each and leaves the rest', () => {
  const list = [task({ id: 'a' }), task({ id: 'b' }), task({ id: 'c' })]
  const r = patchEach(list, { a: { priority: 1 }, b: { priority: 2 } }, at)
  assert.deepEqual(r.tasks.map((t) => t.priority), [1, 2, 3])
  assert.equal(r.refusal, null)
  assert.deepEqual(r.changed, ['a', 'b'])
})

test('a running locked block refuses, the others in the group still change', () => {
  const list = [running({ id: 'a' }), task({ id: 'b' })]
  const moved = patchEach(list, { a: { start: '16:00' }, b: { start: '17:00' } }, at)
  assert.deepEqual(moved.tasks.map((t) => t.start), ['11:30', '17:00'])
  assert.deepEqual(moved.refusal, { reason: 'locked', until: 12 * 60 + 30 })
  const gone = removeEach(list, ['a', 'b'], at)
  assert.deepEqual(gone.tasks.map((t) => t.id), ['a'])
  assert.deepEqual(gone.changed, ['b'])
  assert.equal(gone.refusal.until, 12 * 60 + 30)
})

test('a group shifted past either end of the day stops together', () => {
  const blocks = [{ start: 60, end: 120 }, { start: 1200, end: 1380 }]
  assert.equal(clampShift(blocks, 30), 30)
  assert.equal(clampShift(blocks, 300), 60)
  assert.equal(clampShift(blocks, -300), -60)
  assert.equal(clampShift(blocks, -300, 45), -15)
})

// ---------- Move to ----------

test('moving to a day keeps the time', () => {
  const r = moveToDay([task({ id: 'a', start: '09:00' })], ['a'], FRI, at)
  assert.equal(when(find(r.tasks, 'a')), `${FRI} 09:00`)
})

test('moving to today, when its time has gone, takes the next free time', () => {
  const list = [task({ id: 'old', day: '2026-12-21', start: '09:00' }), task({ id: 'x', start: '12:00' }), task({ id: 'old2', day: '2026-12-21', start: '10:00' })]
  const r = moveToDay(list, ['old', 'old2'], TODAY, at)
  assert.equal(when(find(r.tasks, 'old')), `${TODAY} 13:00`)
  assert.equal(when(find(r.tasks, 'old2')), `${TODAY} 14:00`)
})

test('moving an untimed task to a day leaves it untimed', () => {
  const r = moveToDay([task({ id: 'a', start: null })], ['a'], FRI, at)
  assert.deepEqual([find(r.tasks, 'a').day, find(r.tasks, 'a').start], [FRI, null])
})

test('next week keeps each on its weekday', () => {
  const r = moveByDays([task({ id: 'a' }), task({ id: 'b', day: THU })], ['a', 'b'], 7, at)
  assert.deepEqual(r.tasks.map((t) => t.day), ['2026-12-30', '2026-12-31'])
})

test('next free time doesn\'t count the block itself as in the way', () => {
  const list = [task({ id: 'a', start: '12:00' }), task({ id: 'b', start: '13:00', day: THU })]
  const r = moveToFree(list, ['b'], at)
  assert.equal(when(find(r.tasks, 'b')), `${TODAY} 13:00`)
  assert.equal(when(find(moveToFree(list, ['a'], at).tasks, 'a')), `${TODAY} 12:00`)
})

test('untimed takes the time off, and a missed one comes to today', () => {
  const r = makeUntimed([task({ id: 'a', day: '2026-12-20' }), task({ id: 'b', day: FRI })], ['a', 'b'], at)
  assert.deepEqual(r.tasks.map((t) => [t.day, t.start]), [[TODAY, null], [FRI, null]])
})

// ---------- Copy to ----------

test('copying to days adds one to each, linked as a repeat, and not a second one', () => {
  const list = [task({ id: 'a', gcal: { id: 'e1' }, done: true, doneAt: 5 })]
  const r = copyToDays(list, ['a'], [TODAY, THU, FRI], at)
  const made = newOnes(r, list)
  assert.deepEqual(made.map(when), [`${THU} 14:00`, `${FRI} 14:00`])
  assert.ok(find(r.tasks, 'a').series)
  assert.ok(made.every((t) => t.series === find(r.tasks, 'a').series && !t.done && t.gcal === null))
  assert.deepEqual(r.made, made.map((t) => t.id))
  assert.equal(copyToDays(r.tasks, ['a'], [THU], at).made.length, 0)
})

test('copying to today, when its time has gone, takes the next free time', () => {
  const list = [task({ id: 'a', day: '2026-12-21', start: '09:00' })]
  assert.deepEqual(newOnes(copyToDays(list, ['a'], [TODAY], at), list).map(when), [`${TODAY} 12:00`])
})

// ---------- Paste ----------

test('pasting at a time puts the first there and keeps the others\' distance', () => {
  const list = [task({ id: 'a', start: '09:00' }), task({ id: 'b', day: THU, start: '10:30' })]
  const r = pasteCopies(list, list, { day: '2026-12-28', start: 13 * 60 }, at)
  assert.deepEqual(newOnes(r, list).map(when), ['2026-12-28 13:00', '2026-12-29 14:30'])
})

test('pasting a group near midnight keeps it whole', () => {
  const list = [task({ id: 'a', start: '09:00' }), task({ id: 'b', start: '10:30' })]
  const r = pasteCopies(list, list, { day: FRI, start: 23 * 60 }, at)
  assert.deepEqual(newOnes(r, list).map(when), [`${FRI} 21:30`, `${FRI} 23:00`])
})

test('pasting on a day keeps the times', () => {
  const list = [task({ id: 'a', start: '09:00' }), task({ id: 'b', start: null })]
  const r = pasteCopies(list, list, { day: FRI }, at)
  assert.deepEqual(newOnes(r, list).map(when), [`${FRI} 09:00`, `${FRI} null`])
})

test('an untimed task pasted at a time gets that time', () => {
  const list = [task({ id: 'a', start: null }), task({ id: 'b', start: null, estimate: 30 })]
  const r = pasteCopies(list, list, { day: FRI, start: 600 }, at)
  assert.deepEqual(newOnes(r, list).map(when), [`${FRI} 10:00`, `${FRI} 11:00`])
})

test('a pasted copy joins the repeat on a free day, and is its own task on a day that has one', () => {
  const list = [task({ id: 'a', title: 'Essay', due: '2026-12-30' })]
  const once = pasteCopies(list, list, { day: FRI, start: 600 }, at)
  assert.ok(find(once.tasks, 'a').series)
  assert.equal(find(once.tasks, once.made[0]).series, find(once.tasks, 'a').series)
  assert.equal(deadlineTasks(once.tasks).length, 1)
  const twice = pasteCopies(once.tasks, list, { day: FRI, start: 900 }, at)
  assert.equal(find(twice.tasks, twice.made[0]).series ?? null, null)
})

test('a copy of a task that has gone, or was renamed since, is its own task', () => {
  const old = task({ id: 'a', title: 'Essay' })
  assert.equal(pasteCopies([], [old], { day: FRI, start: 600 }, at).tasks[0].series ?? null, null)
  const renamed = [{ ...old, title: 'Maths' }]
  const r = pasteCopies(renamed, [old], { day: FRI, start: 600 }, at)
  assert.equal(find(r.tasks, r.made[0]).series ?? null, null)
  assert.equal(find(r.tasks, 'a').series ?? null, null)
})

test('pasting what was cut moves the tasks themselves', () => {
  const list = [task({ id: 'a', gcal: { id: 'e1' } }), running({ id: 'b' })]
  const r = pasteMoves(list, [list[0]], { day: FRI, start: 600 }, at)
  assert.equal(r.tasks.length, 2)
  assert.equal(when(find(r.tasks, 'a')), `${FRI} 10:00`)
  assert.deepEqual(find(r.tasks, 'a').gcal, { id: 'e1' })
  assert.equal(pasteMoves(list, [list[1]], { day: FRI, start: 600 }, at).refusal.reason, 'locked')
})

test('a copy that lands on now comes without its lock: that would hold at once, with no undo', () => {
  const list = [task({ id: 'a', day: THU, start: '11:30', locked: true })]
  const onNow = pasteCopies(list, list, { day: TODAY, start: 11 * 60 + 30 }, at)
  assert.equal(find(onNow.tasks, onNow.made[0]).locked, false)
  const later = pasteCopies(list, list, { day: TODAY, start: 15 * 60 }, at)
  assert.equal(find(later.tasks, later.made[0]).locked, true)
  const dragged = copyMoves(list, { a: { day: TODAY, start: '11:30' } }, at)
  assert.equal(find(dragged.tasks, dragged.made[0]).locked, false)
})

test('duplicating puts a copy in the next free time after the block', () => {
  const list = [task({ id: 'a', start: '14:00' }), task({ id: 'b', start: '15:00' })]
  const r = duplicate(list, ['a'], at)
  assert.equal(when(find(r.tasks, r.made[0])), `${TODAY} 16:00`)
  assert.equal(find(r.tasks, r.made[0]).series ?? null, null)
  const morning = [task({ id: 'm', start: '08:00' })] // over by now: not back into the morning
  const m = duplicate(morning, ['m'], at)
  assert.equal(when(find(m.tasks, m.made[0])), `${TODAY} 12:00`)
})

// ---------- The whole day ----------

test('shifting today moves only what hasn\'t started, and never to before now', () => {
  const list = [task({ id: 'now', start: '11:30' }), task({ id: 'a', start: '13:00' }), task({ id: 'b', start: '15:00' }), task({ id: 'd', start: '16:00', done: true })]
  assert.deepEqual(shiftDay(list, TODAY, 30, at).tasks.map((t) => t.start), ['11:30', '13:30', '15:30', '16:00'])
  assert.deepEqual(shiftDay(list, TODAY, -90, at).tasks.map((t) => t.start), ['11:30', '12:00', '14:00', '16:00'])
})

test('clearing a day leaves done blocks, untimed tasks and other days', () => {
  const list = [task({ id: 'a' }), task({ id: 'b', done: true }), task({ id: 'c', start: null }), task({ id: 'd', day: FRI })]
  const r = clearDay(list, TODAY, at)
  assert.deepEqual(r.tasks.map((t) => t.id), ['b', 'c', 'd'])
  assert.deepEqual(r.changed, ['a'])
})

// ---------- All copies ----------

test('copies are the open ones from today on, in the same repeat or with the same title', () => {
  const list = [
    task({ id: 'a', title: 'Gym', series: 's' }),
    task({ id: 'b', title: 'Legs', series: 's', day: THU }),
    task({ id: 'c', title: ' gym', day: FRI }),
    task({ id: 'd', title: 'Gym', day: '2026-12-22' }),
    task({ id: 'e', title: 'Gym', day: FRI, done: true }),
    task({ id: 'f', title: 'Essay', day: FRI }),
  ]
  assert.deepEqual(copiesOf(list, 'a', TODAY).map((t) => t.id), ['b', 'c'])
  assert.deepEqual(copiesOf(list, 'gone', TODAY), [])
})

test('applying to all gives the copies the fields and leaves their days', () => {
  const list = [task({ id: 'a', start: '09:00' }), task({ id: 'b', day: THU }), running({ id: 'c' })]
  const r = applyToCopies(list, 'a', ['b', 'c'], { start: '09:00' }, at)
  assert.equal(when(find(r.tasks, 'b')), `${THU} 09:00`)
  assert.equal(find(r.tasks, 'c').start, '11:30')
  assert.equal(r.refusal.reason, 'locked')
})

test('applying a lock to all skips the copy that\'s running, which it would hold at once', () => {
  const list = [task({ id: 'a', day: FRI, locked: true }), task({ id: 'b', start: '11:30' }), task({ id: 'c', day: THU })]
  const r = applyToCopies(list, 'a', ['b', 'c'], { locked: true, priority: 1 }, at)
  assert.deepEqual(r.tasks.map((t) => [t.locked, t.priority]), [[true, 3], [false, 1], [true, 1]])
})

test('applying a new title to all brings a copy that had left its repeat back in', () => {
  const list = [task({ id: 'a', title: 'Run', series: null }), task({ id: 'b', title: 'Gym', series: 's', day: THU })]
  const r = applyToCopies(list, 'a', ['b'], { title: 'Run' }, { ...at, series: 's' })
  assert.deepEqual(r.tasks.map((t) => [t.title, t.series]), [['Run', 's'], ['Run', 's']])
})

// ---------- Undo ----------

const undo = (tasks, step) => applyStep(tasks, step, 'undo', at)
const redo = (tasks, step) => applyStep(tasks, step, 'redo', at)

test('a step holds only what changed', () => {
  const before = [task({ id: 'a' }), task({ id: 'b' }), task({ id: 'c' })]
  const after = [{ ...before[0], start: '16:00' }, before[1], task({ id: 'd' })]
  const step = diffStep(before, after, 'move')
  assert.equal(step.label, 'move')
  assert.deepEqual(step.changes.map((c) => c.id), ['a', 'c', 'd'])
  assert.deepEqual(step.changes[0], { id: 'a', before: { start: '14:00' }, after: { start: '16:00' } })
  assert.equal(step.changes[1].after, null)
  assert.equal(step.changes[2].before, null)
  assert.equal(diffStep(before, before.map((t) => ({ ...t, gcal: { id: 'e' } })), 'x'), null)
})

test('undo and redo go there and back', () => {
  const before = [task({ id: 'a' }), task({ id: 'c', gcal: { id: 'e1' } })]
  const after = [{ ...before[0], start: '16:00' }, task({ id: 'd' })]
  const step = diffStep(before, after, 'x')
  const back = undo(after, step)
  assert.deepEqual(back.tasks.map((t) => [t.id, t.start]), [['a', '14:00'], ['c', '14:00']])
  assert.equal(find(back.tasks, 'c').gcal, null) // its event is gone from Google: a new one is made
  assert.deepEqual(redo(back.tasks, step).tasks.map((t) => [t.id, t.start]), [['a', '16:00'], ['d', '14:00']])
})

test('Google Calendar hears about an undo: a move goes back, a deleted event is made again, a new one goes', () => {
  const a = task({ id: 'a' })
  a.gcal = { id: 'e1', etag: 'x', sig: sigOf(a) }
  // Moved, and the move already sent to Google; then undone.
  const moved = { ...a, start: '16:00' }
  const sent = { ...moved, gcal: { ...a.gcal, sig: sigOf(moved) } }
  assert.ok(needsPush(undo([sent], diffStep([a], [moved], 'move')).tasks[0], TODAY))
  const back = undo([], diffStep([a], [], 'delete')).tasks[0]
  assert.equal(back.gcal, null)
  assert.ok(needsPush(back, TODAY))
  // Added, linked since, then undone.
  const gone = undo([a], diffStep([], [{ ...a, gcal: undefined }], 'new block')).tasks
  assert.deepEqual(diffTasks([a], gone).deletes, ['e1'])
})

test('undo keeps what changed elsewhere since', () => {
  const before = [task({ id: 'a' })]
  const step = diffStep(before, [{ ...before[0], start: '16:00' }], 'move')
  const now = [{ ...before[0], start: '16:00', helpers: ['a.com'], done: true }]
  const t = undo(now, step).tasks[0]
  assert.deepEqual([t.start, t.helpers, t.done], ['14:00', ['a.com'], true])
})

test('undo of a task that has gone since does nothing', () => {
  const before = [task({ id: 'a' })]
  const step = diffStep(before, [{ ...before[0], start: '16:00' }], 'move')
  assert.equal(undo([], step).changed.length, 0)
})

test('undo can\'t lift a running lock: not by unlocking, moving or removing', () => {
  const on = running({ id: 'a' })
  for (const before of [[{ ...on, locked: false }], [{ ...on, start: '16:00' }], []]) {
    const r = undo([on], diffStep(before, [on], 'x'))
    assert.equal(r.refusal.reason, 'locked')
    assert.deepEqual(r.tasks, [on])
  }
})

test('undoing a link to a repeat leaves no trace of it', () => {
  const list = [task({ id: 'a' })]
  const r = copyToDays(list, ['a'], [THU], at)
  const back = undo(r.tasks, diffStep(list, r.tasks, 'copy'))
  assert.deepEqual(back.tasks, list)
})

test('what one change gives the other copies leaves out its day, done and links', () => {
  const before = [task({ id: 'a', series: 's' })]
  const one = (patch) => shareable(diffStep(before, [{ ...before[0], ...patch }], 'x'))
  assert.deepEqual(one({ start: '16:00', day: THU }), { id: 'a', fields: { start: '16:00' }, series: null })
  assert.deepEqual(one({ title: 'Run', series: null }), { id: 'a', fields: { title: 'Run' }, series: 's' })
  assert.equal(one({ day: THU }), null)
  assert.equal(one({ done: true, doneAt: 4 }), null)
  assert.equal(shareable(diffStep([], [before[0]], 'add')), null)
})

// ---------- The work as a whole ----------

test('a deadline\'s row stands for every open session of its repeat', () => {
  const list = [
    task({ id: 'a', series: 's', due: FRI }),
    task({ id: 'b', series: 's', due: FRI, day: THU }),
    task({ id: 'c', series: 's', due: FRI, done: true }),
    task({ id: 'd', due: FRI }),
  ]
  assert.deepEqual(sessionsOf(list, 'a').map((t) => t.id), ['a', 'b'])
  assert.deepEqual(sessionsOf(list, 'd').map((t) => t.id), ['d'])
  assert.deepEqual(sessionsOf(list, 'gone'), [])
  assert.deepEqual(patchWork(list, 'a', { priority: 1 }, at).tasks.map((t) => t.priority), [1, 1, 3, 3])
  const moved = setDue(list, 'b', '2026-12-31', at).tasks
  assert.deepEqual(moved.map((t) => t.due), ['2026-12-31', '2026-12-31', FRI, FRI])
  assert.equal(deadlineTasks(moved).filter((t) => t.series).length, 1)
})

test('a first deadline starts its tally today; moving or dropping one leaves the tally', () => {
  const [a] = setDue([task({ id: 'a' })], 'a', FRI, at).tasks
  assert.deepEqual([a.due, a.tallyFrom], [FRI, TODAY])
  const old = task({ id: 'b', due: FRI, tallyFrom: '2026-12-01' })
  assert.equal(setDue([old], 'b', THU, at).tasks[0].tallyFrom, '2026-12-01')
  assert.deepEqual(setDue([old], 'b', null, at).tasks, [{ ...old, due: null }])
})
