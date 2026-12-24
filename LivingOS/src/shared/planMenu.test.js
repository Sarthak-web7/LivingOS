// The Plan page's right-click menus, as rows. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockMenu, dayMenu, slotMenu, workMenu } from './planMenu.js'
import { withTaskDefaults } from './tasks.js'

const TODAY = '2026-12-23' // a Wednesday
const FRI = '2026-12-25'
const at = { today: TODAY, nowMin: 12 * 60, dayStart: '08:00' }
let n = 0
const task = (fields) => withTaskDefaults({ id: `t${++n}`, title: `task ${n}`, day: TODAY, start: '14:00', estimate: 60, order: n, ...fields })
const ids = (rows) => rows.filter((r) => !r.sep).map((r) => r.id)
const row = (rows, id) => rows.find((r) => r.id === id)
const block = (tasks, all = tasks, filled = new Set()) => blockMenu({ tasks, all, filled, at })
const day = (key, all) => dayMenu({ day: key, all, clip: null, at })

test('a block ahead: everything but Mark done', () => {
  assert.deepEqual(ids(block([task()])), ['edit', 'timer', 'cut', 'copy', 'duplicate', 'copy-to', 'move-to', 'length', 'priority', 'lock', 'color', 'delete'])
})

test('Mark done shows as it does elsewhere: once the block is over, or its time is in', () => {
  const over = task({ start: '09:00' })
  const ahead = task()
  assert.ok(row(block([over]), 'done'))
  assert.equal(row(block([ahead]), 'done'), undefined)
  assert.ok(row(block([ahead], [ahead], new Set([ahead.id])), 'done'))
  const done = block([task({ start: '09:00', done: true })])
  assert.ok(row(done, 'undone'))
  assert.deepEqual(['timer', 'length', 'priority', 'lock'].filter((id) => row(done, id)), [])
})

test('several blocks: no Edit or timer, and Delete says how many', () => {
  const rows = block([task(), task({ day: FRI })])
  assert.deepEqual(['edit', 'timer', 'apply', 'delete-all'].filter((id) => row(rows, id)), [])
  assert.equal(row(rows, 'delete').label, 'Delete 2 blocks')
})

test('a block that\'s running can\'t be locked from the menu: it would hold at once, with no undo', () => {
  assert.equal(row(block([task({ start: '11:30' })]), 'lock'), undefined)
  assert.equal(row(block([task({ start: '11:30' }), task()]), 'lock'), undefined)
  assert.ok(row(block([task({ start: '11:30', day: FRI })]), 'lock'))
})

test('an untimed task has no length and no lock', () => {
  const rows = block([task({ start: null })])
  assert.deepEqual(['length', 'lock'].filter((id) => row(rows, id)), [])
  assert.ok(row(rows, 'timer') && row(rows, 'done'))
  assert.ok(!row(row(rows, 'move-to').items, 'untimed'))
})

test('ticks show what a block has now; several show one only when they agree', () => {
  const a = task({ priority: 1, estimate: 90, color: 'blue', locked: true })
  const b = task({ priority: 2, estimate: 90, color: 'red' })
  const ticked = (rows, id) => row(rows, id).items.filter((r) => r.checked).map((r) => r.arg)
  const one = block([a])
  assert.deepEqual([ticked(one, 'priority'), ticked(one, 'length'), row(one, 'color').value, row(one, 'lock').checked], [[1], [90], 'blue', true])
  const two = block([a, b])
  assert.deepEqual([ticked(two, 'priority'), ticked(two, 'length'), row(two, 'color').value, row(two, 'lock').checked], [[], [90], undefined, false])
})

test('Copy to: weekdays, every day, the next seven days, next week, a date', () => {
  const items = row(block([task()]), 'copy-to').items
  assert.deepEqual(row(items, 'weekdays').days, ['2026-12-24', FRI, '2026-12-28', '2026-12-29'])
  assert.equal(row(items, 'every-day').days.length, 6)
  const days = items.filter((r) => r.id === 'day')
  assert.deepEqual(days.map((r) => r.label).slice(0, 2), ['Tomorrow', 'Fri 25 Dec'])
  assert.equal(days.length, 6)
  assert.ok(row(items, 'week') && row(items, 'date'))
})

test('Copy to leaves out days past the deadline in one go, and greys days that have a copy', () => {
  const a = task({ due: FRI, series: 's' })
  const items = row(block([a], [a, task({ series: 's', day: '2026-12-24' })]), 'copy-to').items
  assert.deepEqual(row(items, 'weekdays').days, [FRI])
  assert.deepEqual(items.filter((r) => r.id === 'day' && r.disabled).map((r) => r.arg), ['2026-12-24'])
})

test('days offered for a block weeks ahead are its own week\'s', () => {
  const items = row(block([task({ day: '2027-01-12' })]), 'move-to').items
  assert.deepEqual(items.filter((r) => r.id === 'day').map((r) => r.arg), ['2027-01-11', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17'])
})

test('Apply to all and Delete all come with other copies only', () => {
  const a = task({ title: 'Gym' })
  const rows = block([a], [a, task({ title: 'Gym', day: FRI })])
  assert.deepEqual(row(rows, 'apply').items.map((r) => r.arg), ['time', 'look', 'all'])
  assert.equal(row(rows, 'delete-all').label, 'Delete all 2 copies')
})

test('an empty time: paste needs something copied, undo something done', () => {
  const base = { day: TODAY, all: [], clip: null, at, undo: null, redo: null, count: 0 }
  const empty = slotMenu(base)
  assert.deepEqual(ids(empty), ['new', 'paste', 'copy-day', 'copy-day-to', 'shift', 'select-all', 'undo', 'redo', 'clear'])
  assert.deepEqual(empty.filter((r) => r.disabled).map((r) => r.id), ['paste', 'copy-day', 'copy-day-to', 'shift', 'select-all', 'undo', 'redo', 'clear'])
  const full = slotMenu({ ...base, all: [task()], clip: { items: [task()] }, undo: 'move', redo: 'paste', count: 1 })
  assert.deepEqual(full.filter((r) => r.disabled), [])
  assert.deepEqual([row(full, 'undo').label, row(full, 'redo').label], ['Undo move', 'Redo paste'])
})

test('a day: a past one can be copied, not shifted; a done block stays when it\'s cleared', () => {
  const past = day('2026-12-21', [task({ day: '2026-12-21', done: true })])
  assert.ok(!row(past, 'copy-day').disabled)
  assert.ok(row(past, 'shift').disabled && row(past, 'clear').disabled)
  assert.deepEqual(row(past, 'copy-day-to').items.filter((r) => r.id === 'day')[0].label, 'Today')
})

// ---------- On the other pages ----------

test('a task on the timer has Pause and Stop in place of Start', () => {
  const t = task()
  const menu = (timer) => ids(blockMenu({ tasks: [t], all: [t], filled: new Set(), at, timer })).slice(0, 4)
  assert.deepEqual(menu({ taskId: t.id, runningSince: 5 }), ['edit', 'pause', 'stop', 'cut'])
  assert.deepEqual(menu({ taskId: t.id, runningSince: null }), ['edit', 'resume', 'stop', 'cut'])
  assert.deepEqual(menu({ taskId: 'other', runningSince: 5 }), ['edit', 'timer', 'cut', 'copy'])
})

test('a task\'s sites open from the menu, but not one that\'s distracting now', () => {
  const menu = (sites, gated) => blockMenu({ tasks: [task({ sites })], all: [], filled: new Set(), at, gated })
  assert.deepEqual(row(menu(['coursera.org/learn/ml'], []), 'open-site'), { id: 'open-site', arg: 'coursera.org/learn/ml', label: 'Open coursera.org' })
  assert.deepEqual(row(menu(['edx.org', 'cs50.dev'], []), 'open-sites').items.map((r) => r.arg), ['edx.org', 'cs50.dev'])
  assert.equal(row(menu(['youtube.com'], ['youtube.com']), 'open-site'), undefined)
})

test('each page shows the keys it has: the new tab has no Enter, the Time page none of them', () => {
  const t = task({ start: '09:00' })
  const keys = (page) => ['edit', 'done', 'copy', 'delete'].map((id) => row(blockMenu({ tasks: [t], all: [t], filled: new Set(), at, page }), id).keys)
  assert.deepEqual(keys('plan'), ['Enter', 'Ctrl+Enter', 'Ctrl+C', 'Del'])
  assert.deepEqual(keys('home'), [undefined, 'Ctrl+Enter', 'Ctrl+C', 'Del'])
  assert.deepEqual(keys('time'), [undefined, undefined, undefined, undefined])
  assert.ok(row(blockMenu({ tasks: [t], all: [t], filled: new Set(), at, page: 'home' }), 'show'))
})

test('an empty time on the new tab: no Select all, and the way to the Plan page', () => {
  const rows = slotMenu({ day: TODAY, all: [], clip: null, at, undo: null, redo: null, page: 'home' })
  assert.deepEqual(ids(rows), ['new', 'paste', 'copy-day', 'copy-day-to', 'shift', 'undo', 'redo', 'clear', 'plan'])
})

test('a day that isn\'t on the grid has no Select all: its blocks would be picked unseen', () => {
  assert.equal(row(dayMenu({ day: FRI, all: [task({ day: FRI })], clip: null, at, shown: false }), 'select-day'), undefined)
})

const work = (t, all = [t], more = {}) => workMenu({ task: t, all, filled: new Set(), at, ...more })

test('a deadline: its dates, priority, colour, and no clipboard', () => {
  const t = task({ due: FRI, day: FRI })
  const rows = work(t)
  assert.deepEqual(ids(rows), ['edit', 'show', 'deadline', 'priority', 'color', 'delete'])
  const dates = row(rows, 'deadline').items
  assert.deepEqual(dates.filter((r) => r.checked).map((r) => r.arg), [FRI])
  assert.equal(dates.filter((r) => !r.sep).at(-1).label, 'No deadline')
  const none = row(work(task()), 'deadline')
  assert.equal(none.label, 'Set deadline')
  assert.equal(none.items.at(-1).id, 'due-date')
})

test('on a Thursday, tomorrow is Friday: it\'s offered once', () => {
  const t = task({ due: FRI })
  const dates = row(workMenu({ task: t, all: [t], filled: new Set(), at: { ...at, today: '2026-12-24' } }), 'deadline').items.filter((r) => r.id === 'due' && r.arg)
  assert.equal(new Set(dates.map((r) => r.arg)).size, dates.length)
})

test('a repeat is one deadline: no Mark done, the timer goes to today\'s session, Delete takes them all', () => {
  const old = task({ series: 's', due: FRI, day: '2026-12-22', start: '09:00' })
  const now = task({ series: 's', due: FRI })
  const rows = work(old, [old, now])
  assert.equal(row(rows, 'timer').arg, now.id)
  assert.equal(row(rows, 'done'), undefined)
  assert.equal(row(rows, 'delete'), undefined)
  assert.equal(row(rows, 'delete-work').label, 'Delete all 2 copies')
  assert.ok(row(work(old, [old, now], { timer: { taskId: now.id, runningSince: 1 } }), 'pause'))
})

test('Cross out today shows while the tally is open, until it\'s crossed', () => {
  const t = task({ due: FRI })
  assert.equal(row(work(t), 'cross'), undefined)
  assert.ok(row(work(t, [t], { crossable: true }), 'cross'))
  const crossed = task({ due: FRI, tally: [TODAY] })
  assert.equal(row(work(crossed, [crossed], { crossable: true }), 'cross'), undefined)
})

test('finished work can be marked not done or deleted; a finished repeat only looked at', () => {
  const t = task({ start: '09:00', done: true })
  assert.deepEqual(ids(work(t)), ['edit', 'undone', 'show', 'delete'])
  const a = task({ series: 's', done: true })
  assert.deepEqual(ids(work(a, [a, task({ series: 's', done: true })])), ['edit', 'show'])
})
