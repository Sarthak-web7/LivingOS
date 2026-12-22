// Setup's rules: its draft, the suggested limit, the day it plans and what happens in it. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_SETTINGS } from './settings.js'
import { backPerWeek, dayMoments, dayProblem, planDay, readDraft, STEPS, suggestedLimit, taskFrom } from './setup.js'

const at = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime()
const TODAY = '2026-12-23'

test('the suggested limit is half of now, from 30 minutes to 2 hours', () => {
  assert.deepEqual([60, 120, 180, 240, 300].map(suggestedLimit), [30, 60, 90, 120, 120])
})

test('what the limit gives back in a week, never less than nothing', () => {
  assert.equal(backPerWeek(180, 60), 14 * 60)
  assert.equal(backPerWeek(60, 90), 0)
  assert.equal(backPerWeek(null, 60), 0)
})

test('a day has to end after it starts, with room for something in it', () => {
  assert.equal(dayProblem({ dayStart: '08:00', dayEnd: '22:00' }), '')
  assert.match(dayProblem({ dayStart: '10:00', dayEnd: '02:00' }), /midnight/)
  assert.match(dayProblem({ dayStart: '10:00', dayEnd: '10:30' }), /hour/)
  assert.match(dayProblem({ dayStart: '', dayEnd: '22:00' }), /time/)
})

test('the first plan is for today, or tomorrow once under an hour is left', () => {
  assert.equal(planDay({ now: at(14), dayEnd: '22:00' }), TODAY)
  assert.equal(planDay({ now: at(21), dayEnd: '22:00' }), TODAY)
  assert.equal(planDay({ now: at(21, 1), dayEnd: '22:00' }), '2026-12-24')
  assert.equal(planDay({ now: at(1, 30), dayEnd: '22:00' }), TODAY) // past midnight is already the new day
})

test("the day's moments follow the hours and the reminders that are on", () => {
  const s = { ...DEFAULT_SETTINGS, dayStart: '08:00', dayEnd: '22:00' }
  const all = dayMoments(s)
  assert.deepEqual(all.map((m) => m.key), ['plan', 'block', 'drift', 'tally', 'review', 'end'])
  assert.deepEqual(all.filter((m) => m.at).map((m) => m.at), ['08:00', '20:00', '21:30', '22:00'])
  const off = dayMoments({ ...s, remindBlocks: false, driftMin: 0, remindReview: false })
  assert.deepEqual(off.map((m) => m.key), ['plan', 'tally', 'end'])
})

test('a typed line becomes a task at the first free time of the planned day', () => {
  const taken = [{ id: 'a', title: 'Class', day: TODAY, start: '09:00', estimate: 60, done: false }]
  const base = { tasks: taken, day: TODAY, now: at(9, 10), dayStart: '08:00', gated: ['youtube.com'] }
  assert.deepEqual(taskFrom('Essay, 45m', base), { title: 'Essay', estimate: 45, day: TODAY, start: '10:00' })
  assert.deepEqual(taskFrom('Essay, 3pm, 45m', base), { title: 'Essay', estimate: 45, day: TODAY, start: '15:00' })
  assert.equal(taskFrom('  ', base), null)
  assert.equal(taskFrom('3pm', base), null) // a time with nothing to do in it
})

test('planning tomorrow: the task goes there, from the start of the day, unless the line names a day', () => {
  const base = { tasks: [], day: '2026-12-24', now: at(23), dayStart: '08:00', gated: [] }
  assert.deepEqual(taskFrom('Essay', base), { title: 'Essay', day: '2026-12-24', start: '08:00' })
  assert.equal(taskFrom('Essay, fri', base).day, '2026-12-25')
})

test('the site you picked goes on the task; the goal brings its date and top priority', () => {
  const base = { tasks: [], day: TODAY, now: at(9), dayStart: '08:00', gated: [], goal: 'Finish CS50', goalDue: '2027-01-10' }
  assert.deepEqual(taskFrom('Lab, 10am', { ...base, site: 'cs50.harvard.edu' }).sites, ['cs50.harvard.edu'])
  const goal = taskFrom('finish cs50, 1h', base)
  assert.deepEqual([goal.priority, goal.due], [1, '2027-01-10'])
  const other = taskFrom('Laundry', base)
  assert.deepEqual([other.priority, other.due], [undefined, undefined])
})

test('a goal date already behind you is not a deadline', () => {
  const base = { tasks: [], day: TODAY, now: at(9), dayStart: '08:00', gated: [], goal: 'Finish CS50', goalDue: '2026-12-01' }
  assert.equal(taskFrom('Finish CS50', base).due, undefined)
})

test('a draft picks up where it was; a broken or missing one starts over', () => {
  const fresh = readDraft(undefined, DEFAULT_SETTINGS)
  assert.deepEqual([fresh.step, fresh.touched], ['name', {}])
  assert.equal(fresh.s.budgetMin, 60)

  const back = readDraft({ step: 'limit', s: { budgetMin: 90 }, touched: { limit: true } }, DEFAULT_SETTINGS)
  assert.deepEqual([back.step, back.s.budgetMin, back.touched.limit], ['limit', 90, true])
  assert.deepEqual(back.s.sites, DEFAULT_SETTINGS.sites) // what the draft hasn't got comes from the settings

  assert.equal(readDraft({ step: 'gone', s: null }, DEFAULT_SETTINGS).step, 'name')
  assert.equal(readDraft('nonsense', DEFAULT_SETTINGS).step, 'name')
})

test('the steps are named once each, first the name, last ready', () => {
  assert.equal(new Set(STEPS).size, STEPS.length)
  assert.deepEqual([STEPS[0], STEPS.at(-1)], ['name', 'ready'])
})
