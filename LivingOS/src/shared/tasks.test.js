// Tasks: the fields a task carries, quick-add parsing, and the lists built from them. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deadlineTasks, nowAndNext, parseQuickAdd, todayTasks, withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-20' // a Sunday
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, order: n, createdAt: 0, ...fields })

test('tasks saved before colours and notes read as having none', () => {
  const t = withTaskDefaults({ id: 'old', title: 'old', day: TODAY })
  assert.equal(t.color, null)
  assert.equal(t.notes, null)
  assert.equal(withTaskDefaults({ id: 'c', color: 'teal', notes: 'chapter 3' }).color, 'teal')
})

test('quick add reads priority, a start time and a deadline', () => {
  const { fields } = parseQuickAdd('essay p1 at 3pm due fri', TODAY)
  assert.equal(fields.title, 'essay')
  assert.equal(fields.priority, 1)
  assert.equal(fields.start, '15:00')
  assert.equal(fields.due, '2026-12-25')
})

test('quick add reads minutes and am times', () => {
  assert.equal(parseQuickAdd('call mum at 9:05am', TODAY).fields.start, '09:05')
  assert.equal(parseQuickAdd('lab at 15:30', TODAY).fields.start, '15:30')
  assert.equal(parseQuickAdd('lunch at 12pm', TODAY).fields.start, '12:00')
  assert.equal(parseQuickAdd('sleep at 12am', TODAY).fields.start, '00:00')
})

test('quick add leaves impossible times and lone words in the title', () => {
  const { fields } = parseQuickAdd('meet at 25:00', TODAY)
  assert.equal(fields.title, 'meet at 25:00')
  assert.equal(fields.start, undefined)
  assert.equal(parseQuickAdd('look at this', TODAY).fields.title, 'look at this')
  assert.equal(parseQuickAdd('p5 thing', TODAY).fields.title, 'p5 thing')
})

test('a task saved before priorities existed reads as Normal, unscheduled, with no tally', () => {
  const old = withTaskDefaults({ id: 'x', title: 'old', day: TODAY, done: false, order: 1 })
  assert.equal(old.priority, 3)
  assert.equal(old.start, null)
  assert.deepEqual(old.tally, [])
  assert.equal(old.tallyFrom, null)
})

test("today's list: timed tasks by time, then by priority, done last", () => {
  const list = todayTasks(
    [
      task({ title: 'normal' }),
      task({ title: 'done', done: true, doneAt: new Date(2026, 11, 20, 9).getTime() }),
      task({ title: 'late block', start: '16:00' }),
      task({ title: 'top', priority: 1 }),
      task({ title: 'early block', start: '09:30' }),
    ],
    TODAY,
  )
  assert.deepEqual(
    list.map((t) => t.title),
    ['early block', 'late block', 'top', 'normal', 'done'],
  )
})

test('deadline tasks: open ones with a deadline, top priority first, then nearest', () => {
  const list = deadlineTasks(
    [
      task({ title: 'no deadline' }),
      task({ title: 'done', due: '2026-12-22', done: true }),
      task({ title: 'far normal', due: '2027-01-10' }),
      task({ title: 'near normal', due: '2026-12-22' }),
      task({ title: 'top', due: '2027-02-01', priority: 1 }),
    ],
    TODAY,
  )
  assert.deepEqual(
    list.map((t) => t.title),
    ['top', 'near normal', 'far normal'],
  )
})

test('now is the block running at this minute when nothing is in focus', () => {
  const tasks = [task({ title: 'first' }), task({ title: 'block', start: '14:00', estimate: 90 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 45).now.title, 'block')
  assert.equal(nowAndNext(tasks, null, TODAY, 16 * 60).now.title, 'block')
  const focus = { taskId: tasks[0].id }
  assert.equal(nowAndNext(tasks, focus, TODAY, 14 * 60 + 45).now.title, 'first')
})

test('now skips a running block that is already done', () => {
  const tasks = [task({ title: 'free' }), task({ title: 'block', start: '14:00', done: true, doneAt: 1 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 10).now.title, 'free')
})

test("a timed task left over from yesterday shows in today's list without yesterday's time", () => {
  const list = todayTasks([task({ title: 'left over', day: '2026-12-19', start: '09:00' }), task({ title: 'block', start: '10:00' })], TODAY)
  assert.deepEqual(
    list.map((t) => [t.title, t.start]),
    [
      ['block', '10:00'],
      ['left over', null],
    ],
  )
})
