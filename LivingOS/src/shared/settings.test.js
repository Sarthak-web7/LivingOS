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

test('nothing waiting: no line', () => {
  assert.equal(fromTomorrowText(base, null), '')
})

test('a removed site and a bigger budget read as one line, joined with a comma', () => {
  assert.equal(
    fromTomorrowText(base, waiting({ sites: ['youtube.com'], budgetMin: 90 })),
    'From tomorrow: instagram.com off the list, budget 90 min',
  )
})

test('every rule loosened at once still has no middle dot', () => {
  const text = fromTomorrowText(
    { ...base, bossLevel: 'hard' },
    waiting({ sites: [], budgetMin: 120, passLengths: [5, 10, 15, 30, 60], waitSec: 60, holdSec: 2, attempts: 5, bossLevel: 'standard' }),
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
