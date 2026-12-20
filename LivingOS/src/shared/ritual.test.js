// When the morning plan and the evening tally ask for you. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ritualDue, tallyOpensAt } from './ritual.js'

const TODAY = '2026-12-20'
const settings = { setupDone: true, dayStart: '08:00', dayEnd: '22:00' }
const at = (hm) => new Date(`${TODAY}T${hm}:00`).getTime()
const deadline = { id: 'd', title: 'exam', day: TODAY, due: '2026-12-28', done: false, createdAt: at('07:00'), tally: [] }

test('the tally opens two hours before the day ends', () => {
  assert.equal(tallyOpensAt(settings), 20 * 60)
})

test('a day that ends before two in the morning opens the tally at the day start, not before', () => {
  assert.equal(tallyOpensAt({ dayStart: '08:00', dayEnd: '01:00' }), 8 * 60)
  assert.equal(tallyOpensAt({ dayStart: '08:00', dayEnd: '09:00' }), 8 * 60)
})

test('the plan asks once the day has started, until you plan or see it', () => {
  const due = (now, ritual = {}) => ritualDue({ ritual, settings, tasks: [deadline], now: at(now), today: TODAY })
  assert.equal(due('07:59').plan, false)
  assert.equal(due('08:00').plan, true)
  assert.equal(due('19:59').plan, true)
  assert.equal(due('20:00').plan, false)
  assert.equal(due('09:00', { planned: TODAY }).plan, false)
  assert.equal(due('09:00', { planSeen: TODAY }).plan, false)
  assert.equal(due('09:00', { planSeen: '2026-12-19' }).plan, true)
})

test('the tally asks in the evening while a deadline has no mark for today', () => {
  const due = (now, tasks = [deadline], ritual = {}) => ritualDue({ ritual, settings, tasks, now: at(now), today: TODAY })
  assert.equal(due('19:59').tally, false)
  assert.equal(due('20:00').tally, true)
  assert.equal(due('23:30').tally, true)
  assert.equal(due('21:00', [{ ...deadline, tally: [TODAY] }]).tally, false)
  assert.equal(due('21:00', [{ ...deadline, done: true }]).tally, false)
  assert.equal(due('21:00', [{ ...deadline, due: '2026-12-10' }]).tally, false)
  assert.equal(due('21:00', [deadline], { tallySeen: TODAY }).tally, false)
})

test('nothing asks before setup is done', () => {
  const r = ritualDue({ ritual: {}, settings: { ...settings, setupDone: false }, tasks: [deadline], now: at('21:00'), today: TODAY })
  assert.deepEqual(r, { plan: false, tally: false })
})
