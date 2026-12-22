// Tasks: the fields a task carries, quick-add parsing, and the lists built from them. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from '../background/fake-chrome.js'
import { addTask, carriesOver, crossSeries, deadlineTasks, getTasks, nowAndNext, parseQuickAdd, patchTask, removeTask, repeatDays, todayTasks, toPlace, withRepeats, withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-20' // a Sunday
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, order: n, createdAt: 0, ...fields })

test('tasks saved before colours and notes read as having none', () => {
  const t = withTaskDefaults({ id: 'old', title: 'old', day: TODAY })
  assert.equal(t.color, null)
  assert.equal(t.notes, null)
  assert.equal(withTaskDefaults({ id: 'c', color: 'teal', notes: 'chapter 3' }).color, 'teal')
})

test('tasks saved before task sites read as having none', () => {
  const old = withTaskDefaults({ id: 'x', title: 'old', day: TODAY })
  assert.deepEqual([old.sites, old.helpers], [[], []])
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

test('now is the block running at this minute when no timer runs', () => {
  const tasks = [task({ title: 'first' }), task({ title: 'block', start: '14:00', estimate: 90 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 45).now.title, 'block')
  assert.equal(nowAndNext(tasks, null, TODAY, 16 * 60).now.title, 'block')
  const timer = { taskId: tasks[0].id }
  assert.equal(nowAndNext(tasks, timer, TODAY, 14 * 60 + 45).now.title, 'first')
})

test('now skips a running block that is already done', () => {
  const tasks = [task({ title: 'free' }), task({ title: 'block', start: '14:00', done: true, doneAt: 1 })]
  assert.equal(nowAndNext(tasks, null, TODAY, 14 * 60 + 10).now.title, 'free')
})

test("a block left over from an earlier day isn't today's: it waits to be placed again", () => {
  const missed = task({ title: 'missed', day: '2026-12-19', start: '09:00' })
  const old = task({ title: 'no time, from before', start: null })
  const tasks = [missed, old, task({ title: 'block', start: '10:00' }), task({ title: 'tomorrow', day: '2026-12-21', start: '10:00' }), task({ title: 'done', day: '2026-12-19', done: true, doneAt: 1 })]
  assert.deepEqual(todayTasks(tasks, TODAY).map((t) => [t.title, t.start]), [['block', '10:00'], ['no time, from before', null]])
  assert.deepEqual(toPlace(tasks, TODAY).map((t) => t.title), ['missed', 'no time, from before'])
})

test('a task added without a time goes to the first free slot of its day; one with a time keeps it', async () => {
  globalThis.chrome = fakeChrome()
  const day = '2030-01-02'
  await chrome.storage.local.set({ tasks: [task({ day, start: '08:00', estimate: 60 })] })
  const placed = await addTask({ title: 'Read chapter 3', day, estimate: 30 })
  assert.equal(placed.start, '09:00', 'after the 8:00 block, from the start of the day (08:00 by default)')
  const kept = await addTask({ title: 'Call', day, start: '08:30' })
  assert.equal(kept.start, '08:30')
  const { tasks } = await chrome.storage.local.get('tasks')
  assert.deepEqual(tasks.map((t) => t.start), ['08:00', '09:00', '08:30'])
  delete globalThis.chrome
})

test("repeat days: each chosen weekday after the block's day, up to the deadline", () => {
  const every = [0, 1, 2, 3, 4, 5, 6]
  assert.deepEqual(repeatDays('2026-12-20', '2026-12-24', every), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'])
  assert.deepEqual(repeatDays('2026-12-20', '2027-01-02', [1, 3]), ['2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30'])
  assert.deepEqual(repeatDays('2026-12-20', '2026-12-20', every), [])
  assert.deepEqual(repeatDays('2026-12-20', null, every), [])
})

test('repeating copies the block to each day as its own session, once per day', () => {
  const ml = task({ title: 'ML course', start: '11:00', estimate: 60, due: '2026-12-23', priority: 1, color: 'blue', sites: ['coursera.org'], tally: ['2026-12-20'], createdAt: 5 })
  const next = withRepeats([ml], ml.id, ['2026-12-21', '2026-12-22'])
  assert.equal(next[0].series, ml.id)
  const copies = next.slice(1)
  assert.deepEqual(
    copies.map((c) => [c.day, c.start, c.estimate, c.title, c.series, c.done, c.due, c.priority, c.color]),
    [
      ['2026-12-21', '11:00', 60, 'ML course', ml.id, false, '2026-12-23', 1, 'blue'],
      ['2026-12-22', '11:00', 60, 'ML course', ml.id, false, '2026-12-23', 1, 'blue'],
    ],
  )
  assert.ok(copies.every((c) => c.id !== ml.id && c.createdAt === 5))
  assert.deepEqual(copies[0].sites, ['coursera.org'])
  assert.deepEqual(copies[0].tally, ['2026-12-20'], 'one tally for the whole deadline')
  assert.equal(withRepeats(next, copies[1].id, ['2026-12-21', '2026-12-23']).length, 4, 'a day that already has a session is skipped')
})

test("a repeated task is one deadline, crossed out as one, and a missed session isn't carried to today", () => {
  const first = task({ title: 'ML', day: '2026-12-19', start: '11:00', due: '2026-12-24' })
  const all = withRepeats([first], first.id, ['2026-12-20', '2026-12-21'])
  assert.deepEqual(deadlineTasks(all).map((t) => t.day), ['2026-12-19'], 'its earliest open session stands for it')
  assert.deepEqual(todayTasks(all, TODAY).map((t) => t.day), ['2026-12-20'])
  assert.equal(carriesOver(all[0], TODAY), false)
  assert.equal(carriesOver(task({ day: '2026-12-19' }), TODAY), true, 'a one-off task left over still does')
  assert.ok(crossSeries(all, all[2].id, TODAY).every((t) => t.tally.includes(TODAY)))
  const other = task({ title: 'other' })
  assert.deepEqual(crossSeries([other, ...all], other.id, TODAY).map((t) => t.tally.includes(TODAY)), [true, false, false, false])
})

test('tasks saved before locks read as unlocked', () => {
  assert.equal(withTaskDefaults({ id: 'x', title: 'old', day: TODAY }).locked, false)
})

test('a locked block mid-block refuses a move and a delete, and takes a tick', async () => {
  globalThis.chrome = fakeChrome()
  const lab = { id: 'lab', title: 'Lab 3', day: '2026-12-22', start: '10:00', estimate: 60, locked: true, done: false }
  await chrome.storage.local.set({ tasks: [lab] })
  const mid = new Date(2026, 11, 22, 10, 30).getTime()

  assert.deepEqual(await patchTask('lab', { start: '12:00' }, mid), { ok: false, reason: 'locked', until: 660 })
  assert.deepEqual(await removeTask('lab', mid), { ok: false, reason: 'locked', until: 660 })
  assert.equal((await getTasks())[0].start, '10:00')
  assert.equal((await getTasks()).length, 1)

  await patchTask('lab', { done: true, doneAt: mid }, mid)
  assert.equal((await getTasks())[0].done, true)

  const after = new Date(2026, 11, 22, 11, 0).getTime()
  await patchTask('lab', { start: '12:00' }, after)
  assert.equal((await getTasks())[0].start, '12:00')
})

test('a repeated locked block is locked on every day', () => {
  const lab = task({ start: '10:00', estimate: 60, locked: true, due: '2026-12-23' })
  const all = withRepeats([lab], lab.id, ['2026-12-21', '2026-12-22'])
  assert.equal(all.length, 3)
  assert.ok(all.every((t) => t.locked === true))
})
