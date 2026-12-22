// The goal's one line, on the gate and the morning plan. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { goalText } from './goal.js'

const TODAY = '2026-12-23'

test('the goal, with the days left when it has a date', () => {
  assert.equal(goalText({ goal: 'Finish CS50', goalDue: null }, TODAY), 'Finish CS50')
  assert.equal(goalText({ goal: ' Finish CS50 ', goalDue: '2027-01-04' }, TODAY), 'Finish CS50, 12 days left')
  assert.equal(goalText({ goal: 'Finish CS50', goalDue: '2026-12-24' }, TODAY), 'Finish CS50, 1 day left')
  assert.equal(goalText({ goal: 'Finish CS50', goalDue: TODAY }, TODAY), 'Finish CS50, due today')
})

test('a date gone by stops counting', () => {
  assert.equal(goalText({ goal: 'Finish CS50', goalDue: '2026-12-01' }, TODAY), 'Finish CS50')
})

test('no goal, no line', () => {
  assert.equal(goalText({ goal: '', goalDue: '2027-01-04' }, TODAY), '')
  assert.equal(goalText({}, TODAY), '')
})
