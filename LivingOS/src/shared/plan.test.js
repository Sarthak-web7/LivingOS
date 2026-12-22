// The day plan: time blocks, snapping, and how blocks sit side by side. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockLength, blockOf, canMarkDone, columnAt, doneEarly, elapsed, filledByYou, firstFree, layoutBlocks, minLabel, nextAsk, planReached, plannedSeconds, siteSeconds, snap, suggestStart, timeIn } from './plan.js'

const DAY = '2026-12-20'
let n = 0
const task = (fields) => ({ id: `b${++n}`, title: `b${n}`, day: DAY, done: false, order: n, estimate: null, start: null, ...fields })

test('times snap to the nearest quarter hour', () => {
  assert.equal(snap(67), 60)
  assert.equal(snap(68), 75)
  assert.equal(snap(-10), 0)
  assert.equal(snap(1500), 1440)
})

test('a block lasts its estimate, or an hour, and stops at midnight', () => {
  assert.deepEqual(blockOf(task({ start: '09:30', estimate: 45 })), { start: 570, end: 615 })
  assert.deepEqual(blockOf(task({ start: '14:00' })), { start: 840, end: 900 })
  assert.deepEqual(blockOf(task({ start: '23:30', estimate: 60 })), { start: 1410, end: 1440 })
  assert.equal(blockOf(task({})), null)
})

test('overlapping blocks share the width; a block on its own gets all of it', () => {
  const a = task({ start: '09:00', estimate: 60 })
  const b = task({ start: '09:30', estimate: 60 })
  const c = task({ start: '12:00', estimate: 30 })
  const other = task({ start: '09:00', day: '2026-12-21' })
  const laid = layoutBlocks([a, b, c, other], DAY)
  const of = (t) => laid.find((x) => x.task.id === t.id)
  assert.equal(laid.length, 3)
  assert.deepEqual([of(a).col, of(a).cols], [0, 2])
  assert.deepEqual([of(b).col, of(b).cols], [1, 2])
  assert.deepEqual([of(c).col, of(c).cols], [0, 1])
})

test('a block that ends as the next starts does not share its width', () => {
  const a = task({ start: '09:00', estimate: 60 })
  const b = task({ start: '10:00', estimate: 60 })
  const laid = layoutBlocks([a, b], DAY)
  assert.deepEqual(laid.map((x) => x.cols), [1, 1])
})

test('minute labels read like a clock', () => {
  assert.equal(minLabel(0), '00:00')
  assert.equal(minLabel(615), '10:15')
  assert.equal(minLabel(1440), '24:00')
})

test('a point across the week falls in one of its day columns', () => {
  assert.equal(columnAt(0, 700, 7), 0)
  assert.equal(columnAt(99, 700, 7), 0)
  assert.equal(columnAt(100, 700, 7), 1)
  assert.equal(columnAt(699, 700, 7), 6)
  assert.equal(columnAt(-40, 700, 7), 0)
  assert.equal(columnAt(900, 700, 7), 6)
  assert.equal(columnAt(300, 700, 1), 0)
})

test('blockLength: the length, or what is left while it runs', () => {
  assert.equal(blockLength(540, 600), '1h')
  assert.equal(blockLength(660, 750), '1h 30m')
  assert.equal(blockLength(540, 570), '30m')
  assert.equal(blockLength(570, 630, 605), '25m left')
  assert.equal(blockLength(570, 630, 629.5), '1m left')
  assert.equal(blockLength(570, 630, 650), '1h') // liveAt past the end: just the length
  assert.equal(blockLength(570, 630, 560), '1h') // before it starts
})

test('elapsed: share of a block already gone, clamped', () => {
  assert.equal(elapsed(570, 630, 600), 0.5)
  assert.equal(elapsed(570, 630, 500), 0)
  assert.equal(elapsed(570, 630, 700), 1)
})

test("a task's planned length: its estimate, else a block's hour, else nothing", () => {
  assert.equal(plannedSeconds(task({ estimate: 90 })), 5400)
  assert.equal(plannedSeconds(task({ start: '10:00' })), 3600)
  assert.equal(plannedSeconds(task({})), 0)
  assert.equal(plannedSeconds(null), 0)
})

test('the tick shows once the block is over; untimed tasks have it all day', () => {
  const block = task({ start: '10:00', estimate: 60 }) // 10:00 to 11:00 on DAY
  assert.equal(canMarkDone(block, DAY, 630), false, 'during the block')
  assert.equal(canMarkDone(block, DAY, 540), false, 'before it')
  assert.equal(canMarkDone(block, DAY, 660), true, 'at 11:00')
  assert.equal(canMarkDone(block, '2026-12-21', 0), true, 'a day later')
  assert.equal(canMarkDone(block, '2026-12-19', 1439), false, 'a day before')
  assert.equal(canMarkDone(task({}), DAY, 0), true, 'no time')
  assert.equal(canMarkDone(task({ start: '10:00', day: null }), DAY, 0), true, 'no day')
})

const worked = (tasks, byYou = {}) => ({ tasks, byYou })

test("site seconds: what a task got from its own sites, without the part added by you", () => {
  const day = worked({ ml: 3600, read: 1200 }, { ml: 600, read: 1200 })
  assert.equal(siteSeconds(day, 'ml'), 3000)
  assert.equal(siteSeconds(day, 'read'), 0)
  assert.equal(siteSeconds(day, 'none'), 0)
  assert.equal(siteSeconds({ tasks: { ml: 60 } }, 'ml'), 60, 'a day saved before byYou')
})

test('tasks whose planned time is all in from their sites, at any hour, mark themselves done', () => {
  const ml = task({ id: 'ml', estimate: 90 })
  const essay = task({ id: 'essay', start: '14:00' }) // an hour, planned for later today
  const loose = task({ id: 'loose' }) // nothing planned
  const shut = task({ id: 'shut', estimate: 30, done: true })
  const tasks = [ml, essay, loose, shut]
  assert.deepEqual(planReached(tasks, worked({ ml: 5399, essay: 3600, loose: 9000, shut: 9000 })), ['essay'])
  assert.deepEqual(planReached(tasks, worked({ ml: 5400 })), ['ml'])
  assert.deepEqual(planReached(tasks, worked({})), [])
  assert.deepEqual(planReached(tasks, worked({ ml: 5400 }, { ml: 1 })), [], 'a second added by you, and the sites alone fall short')
})

test("time in only with the timer (or time you added) doesn't mark a task: it asks", () => {
  const read = task({ id: 'read', estimate: 60 }) // a book: all timer
  const ml = task({ id: 'ml', estimate: 60 }) // all on its sites
  const mix = task({ id: 'mix', estimate: 60 })
  const shut = task({ id: 'shut', estimate: 60, done: true })
  const short = task({ id: 'short', estimate: 60 })
  const tasks = [read, ml, mix, shut, short]
  const day = worked({ read: 3600, ml: 3600, mix: 3600, shut: 3600, short: 3599 }, { read: 3600, mix: 600, shut: 3600, short: 3599 })
  assert.deepEqual(timeIn(tasks, day), ['read', 'mix'])
  assert.deepEqual(planReached(tasks, day), ['ml'])
  assert.equal(filledByYou(shut, day), true, 'done, its tick still works both ways')
  assert.equal(filledByYou(ml, day), false, 'marked by its sites: the tick waits for the block to end')
})

test('done early: done before its block was over', () => {
  const at = (h, m = 0) => new Date(2026, 11, 20, h, m).getTime()
  const block = (doneAt) => task({ start: '13:00', estimate: 60, done: true, doneAt }) // 13:00 to 14:00 on DAY
  assert.equal(doneEarly(block(at(11))), true, 'done at 11 for 13:00')
  assert.equal(doneEarly(block(at(13, 59))), true)
  assert.equal(doneEarly(block(at(14))), false, 'at the end')
  assert.equal(doneEarly(block(at(16))), false, 'ticked after')
  assert.equal(doneEarly(task({ start: '09:00', day: '2026-12-21', done: true, doneAt: at(23) })), true, 'a day ahead')
  assert.equal(doneEarly({ ...block(at(11)), done: false }), false, 'not done')
  assert.equal(doneEarly(task({ done: true, doneAt: at(11) })), false, 'no time')
})

test('"Done?" is asked once a day per task, one at a time', () => {
  const tasks = [task({ id: 'read' }), task({ id: 'nap' })]
  let s = nextAsk(null, tasks, ['read', 'nap'], DAY, 100)
  assert.deepEqual(s, { day: DAY, open: { taskId: 'read', at: 100 }, asked: ['read'] })
  assert.equal(nextAsk(s, tasks, ['read', 'nap'], DAY, 200), s, 'still open: the same state')
  s = nextAsk({ ...s, open: null }, tasks, ['read', 'nap'], DAY, 300)
  assert.deepEqual(s.open, { taskId: 'nap', at: 300 })
  s = nextAsk({ ...s, open: null }, tasks, ['read', 'nap'], DAY, 400)
  assert.equal(s.open, null, 'each asked once')
  assert.deepEqual(nextAsk(s, tasks, ['read'], '2026-12-21', 500).open, { taskId: 'read', at: 500 }, 'again on another day')
  const open = { day: DAY, open: { taskId: 'read', at: 1 }, asked: ['read'] }
  assert.equal(nextAsk(open, [{ ...tasks[0], done: true }], [], DAY, 600).open, null, 'closes when its task is done')
  assert.equal(nextAsk(open, [], [], DAY, 600).open, null, 'or gone')
})

test('a task with no time goes to the first free stretch of its length', () => {
  const blocks = [task({ start: '09:00', estimate: 60 }), task({ start: '10:30', estimate: 30 }), task({ day: '2026-12-21', start: '11:00' })]
  assert.equal(firstFree(blocks, DAY, 540, 60), 660, 'past 9 to 10 and 10:30 to 11: 11:00')
  assert.equal(firstFree(blocks, DAY, 540, 30), 600, '10:00 to 10:30 fits half an hour')
  assert.equal(firstFree(blocks, DAY, 547, 30), 600, 'from 9:07, the next quarter hour that fits')
  assert.equal(firstFree(blocks, '2026-12-21', 660, 60), 720, "another day's blocks only")
  assert.equal(firstFree([], DAY, 1430, 60), 1425, "nothing fits before midnight: it sits at the last quarter hour")
})

test('suggested start: from now today, from the start of your day otherwise', () => {
  const blocks = [task({ start: '09:00', estimate: 60 })]
  const o = { today: DAY, nowMin: 9 * 60 + 20, dayStart: '08:00' }
  assert.equal(suggestStart(blocks, DAY, 30, o), 600, '9:20, and 9 to 10 is taken: 10:00')
  assert.equal(suggestStart(blocks, DAY, null, { ...o, nowMin: 300 }), 480, 'before your day starts: its start, for an hour')
  assert.equal(suggestStart(blocks, '2026-12-21', 60, o), 480, 'another day: the start of your day')
})
