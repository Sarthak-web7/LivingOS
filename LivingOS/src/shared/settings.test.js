// The line Settings shows while a looser rule waits for tomorrow. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SETTINGS, fromTomorrowText } from './settings.js'

const base = { ...DEFAULT_SETTINGS, setupDone: true }
const waiting = (patch) => ({ from: '2026-12-22', settings: { ...base, ...patch } })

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
