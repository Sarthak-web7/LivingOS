// The gate's rules: which screen, the odds and the draw, break lengths, passes, tries and the countdown's line.
// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  breakLengths,
  breakNo,
  defaultLength,
  drawBoss,
  fightLine,
  fightsLeft,
  sitesShut,
  oddsFor,
  passFor,
  revealSteps,
  taskChoices,
  taskPassMinutes,
  triesBackAt,
  triesUsed,
  triesOf,
  pauseClock,
  VISIT_MS,
} from './gateFlow.js'
import { normalizeDay } from './store.js'

test('odds by break and level', () => {
  assert.deepEqual(oddsFor(1, 'standard'), { easy: 60, medium: 30, hard: 10 })
  assert.deepEqual(oddsFor(2, 'standard'), { easy: 35, medium: 45, hard: 20 })
  assert.deepEqual(oddsFor(7, 'standard'), { easy: 15, medium: 45, hard: 40 })
  assert.deepEqual(oddsFor(1, 'hard'), { easy: 35, medium: 45, hard: 20 })
  assert.deepEqual(oddsFor(3, 'hard'), { easy: 15, medium: 45, hard: 40 })
  assert.deepEqual(oddsFor(1, 'brutal'), { easy: 0, medium: 40, hard: 60 })
})

test('a new day starts at break 1', () => {
  assert.equal(breakNo(normalizeDay(null)), 1)
  assert.equal(breakNo({ gate: { breaks: 2 } }), 3)
})

test('the draw follows the odds', () => {
  const o = { easy: 60, medium: 30, hard: 10 }
  assert.equal(drawBoss(o, 0), 'easy')
  assert.equal(drawBoss(o, 0.59), 'easy')
  assert.equal(drawBoss(o, 0.6), 'medium')
  assert.equal(drawBoss(o, 0.89), 'medium')
  assert.equal(drawBoss(o, 0.9), 'hard')
  assert.equal(drawBoss({ easy: 0, medium: 40, hard: 60 }, 0), 'medium')
})

test('break lengths: up to the break length, 5 and 10 from the third break', () => {
  assert.deepEqual(breakLengths([5, 10, 15, 30], 10, 1), [5, 10])
  assert.deepEqual(breakLengths([5, 10, 15, 30], 30, 2), [5, 10, 15, 30])
  assert.deepEqual(breakLengths([5, 10, 15, 30], 30, 3), [5, 10])
  assert.deepEqual(breakLengths([15, 30], 30, 3), [15])
  assert.equal(defaultLength([5, 10], 10), 10)
  assert.equal(defaultLength([5, 10], 15), 10)
})

test('a task pass runs to the block end, 15 to 60 minutes', () => {
  const task = { day: '2026-12-22', start: '10:00', estimate: 120 }
  assert.equal(taskPassMinutes(task, '2026-12-22', 11 * 60 + 20), 40)
  assert.equal(taskPassMinutes(task, '2026-12-22', 10 * 60), 60)
  assert.equal(taskPassMinutes(task, '2026-12-22', 11 * 60 + 55), 15)
  assert.equal(taskPassMinutes(task, '2026-12-22', 13 * 60), 15)
  assert.equal(taskPassMinutes(task, '2026-12-22', 8 * 60), 15)
  assert.equal(taskPassMinutes({ ...task, day: '2026-12-21' }, '2026-12-22', 11 * 60), 15)
})

test('passes: a break runs its length, a lock cuts a break short', () => {
  const now = 1_000_000
  assert.equal(passFor({ method: 'boss', minutes: 10, now }).pass.minutes, 10)
  assert.equal(passFor({ method: 'boss', minutes: 10, now, lockStartMs: now + 180_000 }).pass.end, now + 180_000)
  assert.deepEqual(passFor({ method: 'boss', minutes: 10, now, lockStartMs: now }), { ok: false, reason: 'locked' })
  const task = passFor({ method: 'task', minutes: 40, taskId: 'a', now, lockStartMs: now + 60_000 })
  assert.deepEqual(task.pass, { start: now, end: now + 2_400_000, minutes: 40, method: 'task', taskId: 'a' })
  assert.equal(passFor({ method: 'emergency', minutes: 30, now }).pass.minutes, 5)
})

test('a break with no lock ahead runs its full length', () => {
  const now = 1_000_000
  assert.deepEqual(passFor({ method: 'boss', minutes: 10, now, lockStartMs: null }).pass, { start: now, end: now + 600_000, minutes: 10, method: 'boss' })
})

test('sites are shut once the limit is used, or during a lock', () => {
  assert.equal(sitesShut({ lock: null, budgetMin: 60, distractedSec: 3599 }), false)
  assert.equal(sitesShut({ lock: null, budgetMin: 60, distractedSec: 3600 }), true)
  assert.equal(sitesShut({ lock: { id: 'a' }, budgetMin: 60, distractedSec: 0 }), true)
  assert.equal(sitesShut({ lock: null, budgetMin: 0, distractedSec: 0 }), true, 'a limit of 0 is always used')
})

test("task chips: today's open tasks, the current one first, three at most", () => {
  const t = (id, start, extra = {}) => ({ id, title: id, day: '2026-12-22', start, estimate: 60, order: 0, ...extra })
  const tasks = [t('a', '09:00'), t('b', '11:00'), t('c', '13:00'), t('d', '15:00'), t('done', '10:00', { done: true, doneAt: 1 }), t('other', '09:00', { day: '2026-12-23' })]
  assert.deepEqual(taskChoices(tasks, tasks[2], '2026-12-22').map((x) => x.id), ['c', 'a', 'b'])
  assert.deepEqual(taskChoices(tasks, null, '2026-12-22').map((x) => x.id), ['a', 'b', 'c'])
})

test('the reveal steps across the three shapes, slows, and stops on the drawn one in about 1.5 s', () => {
  for (const drawn of ['easy', 'medium', 'hard']) {
    const steps = revealSteps(drawn)
    assert.equal(steps.at(-1).index, ['easy', 'medium', 'hard'].indexOf(drawn))
    const total = steps.reduce((n, x) => n + x.ms, 0)
    assert.ok(total >= 1200 && total <= 1700, `${drawn} takes ${total} ms`)
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].ms >= steps[i - 1].ms, 'it slows, never speeds up')
    for (let i = 1; i < steps.length; i++) assert.equal(steps[i].index, (steps[i - 1].index + 1) % 3, 'one shape at a time, left to right')
  }
})

test('tries are counted per visit: 20 minutes without a fight starts a new one', () => {
  const entry = { used: 2, at: 1_000_000 }
  assert.equal(triesUsed(entry, 1_000_000 + VISIT_MS - 1), 2)
  assert.equal(triesUsed(entry, 1_000_000 + VISIT_MS), 0)
  assert.equal(triesUsed(undefined, 5), 0)
  assert.equal(triesBackAt(entry), 1_000_000 + 20 * 60_000)
})

test('spent fights come back by themselves 20 minutes after the last one, all of them', () => {
  const entry = { used: 3, at: 1_000_000 }
  assert.equal(fightsLeft(entry, 3, 1_000_000 + VISIT_MS - 1), 0)
  assert.equal(fightsLeft(entry, 3, 1_000_000 + VISIT_MS), 3)
  assert.equal(fightsLeft({ used: 1, at: 1_000_000 }, 3, 1_000_001), 2)
  assert.equal(fightsLeft({ used: 3, at: 1_000_000 }, 2, 1_000_001), 0, 'never below none, when the setting came down')
})

test('the countdown shows one line of yours at a time, taking turns from visit to visit', () => {
  const all = { goal: 'Finish CS50, 12 days left', instead: ' Drink some water ', worthLine: 'Last 4 breaks here: 3 not worth it' }
  const at = (visitNo) => fightLine({ ...all, visitNo })
  assert.deepEqual([1, 2, 3, 4].map(at), ['Finish CS50, 12 days left', 'Instead: Drink some water', 'Last 4 breaks here: 3 not worth it', 'Finish CS50, 12 days left'])
  assert.equal(fightLine({ goal: '', instead: 'Read', worthLine: null, visitNo: 7 }), 'Instead: Read')
  assert.equal(fightLine({ goal: '', instead: '  ', worthLine: null, visitNo: 1 }), '')
  assert.equal(fightLine({ goal: 'A', instead: '', worthLine: null, visitNo: 0 }), 'A')
})

test('a site with no tries spent yet has a real entry, so the break steps show', () => {
  assert.deepEqual(triesOf({}, 'reddit.com'), { used: 0, at: 0 })
  assert.deepEqual(triesOf(undefined, 'reddit.com'), { used: 0, at: 0 })
  assert.equal(triesUsed(triesOf({}, 'reddit.com'), Date.now()), 0)
  assert.deepEqual(triesOf({ 'reddit.com': { used: 2, at: 5 } }, 'reddit.com'), { used: 2, at: 5 })
})

test('the pause clock counts 10 s of visible time in 10 s, and nothing while hidden', () => {
  const tick = pauseClock(0)
  let t = 0
  let elapsed = 0
  while (t < 10_000) elapsed = tick((t += 100), true)
  assert.ok(Math.abs(elapsed - 10) < 1e-9, `10 s visible: ${elapsed}`)
  const half = pauseClock(0)
  for (t = 100; t <= 5000; t += 100) elapsed = half(t, t > 2000)
  assert.ok(Math.abs(elapsed - 3) < 1e-9, `3 of 5 s visible: ${elapsed}`)
})

test('a long gap between ticks counts at most a quarter second', () => {
  const tick = pauseClock(0)
  assert.equal(tick(60_000, true), 0.25)
  assert.equal(tick(60_100, true), 0.35)
})
