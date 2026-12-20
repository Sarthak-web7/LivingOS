// Deadline tallies: one mark per day from when the countdown began to the deadline. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crossedToday, daysLeft, isUrgent, tallySlots } from './tally.js'

const TODAY = '2026-12-20'
const at = (key) => new Date(`${key}T10:00:00`).getTime()
const task = (fields) => ({ id: 'x', title: 'x', createdAt: at(TODAY), done: false, ...fields })

test('a task made today, due in four days, has five slots: today, then four left', () => {
  assert.deepEqual(tallySlots(task({ due: '2026-12-24' }), TODAY), ['today', 'left', 'left', 'left', 'left'])
})

test("today's mark, once crossed, reads as crossed", () => {
  const t = task({ due: '2026-12-24', tally: [TODAY] })
  assert.deepEqual(tallySlots(t, TODAY).slice(0, 2), ['crossed', 'left'])
  assert.equal(crossedToday(t, TODAY), true)
  assert.equal(crossedToday(task({ due: '2026-12-24' }), TODAY), false)
})

test('days that went by without a mark are missed', () => {
  const t = task({ createdAt: at('2026-12-18'), due: '2026-12-22' })
  assert.deepEqual(tallySlots(t, TODAY), ['missed', 'missed', 'today', 'left', 'left'])
})

test('the countdown starts at tallyFrom when the deadline was set later', () => {
  const t = task({ createdAt: at('2026-12-01'), tallyFrom: '2026-12-19', due: '2026-12-21', tally: ['2026-12-19'] })
  assert.deepEqual(tallySlots(t, TODAY), ['crossed', 'today', 'left'])
})

test('a deadline before the task was made gives one slot, never an empty row', () => {
  assert.deepEqual(tallySlots(task({ due: TODAY, createdAt: at('2026-12-25') }), TODAY), ['today'])
  const past = task({ due: '2026-12-15', createdAt: at('2026-12-18') })
  assert.deepEqual(tallySlots(past, TODAY), ['missed'])
  assert.equal(daysLeft(past, TODAY), -5)
})

test('a 120-day deadline has 121 slots', () => {
  assert.equal(tallySlots(task({ due: '2027-04-19' }), TODAY).length, 121)
})

test('no deadline, no tally', () => {
  assert.deepEqual(tallySlots(task({}), TODAY), [])
  assert.equal(daysLeft(task({}), TODAY), null)
})

test('urgent from two days left, including overdue', () => {
  assert.equal(isUrgent(task({ due: '2026-12-23' }), TODAY), false)
  assert.equal(isUrgent(task({ due: '2026-12-22' }), TODAY), true)
  assert.equal(isUrgent(task({ due: TODAY }), TODAY), true)
  assert.equal(isUrgent(task({ due: '2026-12-01' }), TODAY), true)
  assert.equal(isUrgent(task({}), TODAY), false)
})
