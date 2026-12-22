// The line Settings shows while a looser rule waits for tomorrow. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SETTINGS, fromTomorrowText, splitChange } from './settings.js'

const base = { ...DEFAULT_SETTINGS, setupDone: true }
const waiting = (patch) => ({ from: '2026-12-22', settings: { ...base, ...patch } })

test('reminder settings default on, check-in at 45 minutes', () => {
  const { remindBlocks, driftMin, remindReview, remindNotices, systemNotify } = DEFAULT_SETTINGS
  assert.deepEqual(
    { remindBlocks, driftMin, remindReview, remindNotices, systemNotify },
    { remindBlocks: true, driftMin: 45, remindReview: true, remindNotices: true, systemNotify: true },
  )
})

test('turning reminders off is not a loosening', () => {
  const off = { ...base, driftMin: 0, remindBlocks: false, remindReview: false, remindNotices: false, systemNotify: false }
  assert.deepEqual(splitChange(base, off).loosened, [])
  assert.equal(splitChange(base, off).now.driftMin, 0)
})

test('what setup learned about you applies at once: none of it loosens a rule', () => {
  const next = { ...base, goal: 'Finish CS50', goalDue: '2027-01-10', instead: 'Drink some water', baselineMin: 180 }
  const { now, loosened } = splitChange(base, next)
  assert.deepEqual(loosened, [])
  assert.deepEqual([now.goal, now.goalDue, now.instead, now.baselineMin], ['Finish CS50', '2027-01-10', 'Drink some water', 180])
  assert.deepEqual([DEFAULT_SETTINGS.goal, DEFAULT_SETTINGS.goalDue, DEFAULT_SETTINGS.instead, DEFAULT_SETTINGS.baselineMin], ['', null, '', null])
})

test('nothing waiting: no line', () => {
  assert.equal(fromTomorrowText(base, null), '')
})

test('a removed site and a bigger limit read as one line, joined with a comma', () => {
  assert.equal(
    fromTomorrowText(base, waiting({ sites: ['youtube.com'], budgetMin: 90 })),
    'From tomorrow: instagram.com off the list, limit 90 min',
  )
})

test('every rule loosened at once still has no middle dot', () => {
  const text = fromTomorrowText(
    { ...base, bossLevel: 'hard' },
    waiting({ sites: [], budgetMin: 120, passLengths: [5, 10, 15, 30, 60], breakMin: 30, holdSec: 2, attempts: 5, bossLevel: 'standard' }),
  )
  assert.match(text, /^From tomorrow: /)
  assert.ok(!text.includes('·'), text)
})

test('the island switch applies on Save, either way', () => {
  assert.equal(DEFAULT_SETTINGS.island, true)
  const off = splitChange({ ...base, island: true }, { ...base, island: false })
  assert.equal(off.now.island, false)
  assert.deepEqual(off.loosened, [])
  const on = splitChange({ ...base, island: false }, { ...base, island: true })
  assert.equal(on.now.island, true)
  assert.deepEqual(on.loosened, [])
})

test('break length: raising it waits for tomorrow, lowering applies now', () => {
  const cur = { ...DEFAULT_SETTINGS, setupDone: true, breakMin: 10 }
  const up = splitChange(cur, { ...cur, breakMin: 15 })
  assert.equal(up.now.breakMin, 10)
  assert.deepEqual(up.loosened, ['break 15 min'])
  const down = splitChange(cur, { ...cur, breakMin: 5 })
  assert.equal(down.now.breakMin, 5)
  assert.deepEqual(down.loosened, [])
})

test('the wait is gone from the defaults and from loosening', () => {
  assert.equal('waitSec' in DEFAULT_SETTINGS, false)
  assert.equal(DEFAULT_SETTINGS.breakMin, 10)
  const cur = { ...DEFAULT_SETTINGS, waitSec: 180 }
  assert.deepEqual(splitChange(cur, { ...cur, waitSec: 60 }).loosened, [])
})
