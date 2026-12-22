// The gate's rules: which screen, the odds and the draw, break lengths, passes and the card's lines.
// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  breakLengths,
  breakNo,
  cardLines,
  defaultLength,
  drawBoss,
  sitesShut,
  nextStepFor,
  oddsFor,
  passFor,
  revealSteps,
  setNextStep,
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

test('card lines: next step, deadline, next block, visits, verdicts; three at most, rotated', () => {
  const task = { id: 'a', title: 'Lab 3', due: '2026-12-24' } // a Thursday, two days after 2026-12-22
  const next = { id: 'b', title: 'Gym', day: '2026-12-22', start: '16:00', estimate: 60 }
  const all = cardLines({ task, nextStep: 'the methods paragraph', tasks: [task, next], today: '2026-12-22', nowMin: 15 * 60 + 35, visitNo: 1, usedMin: 42, worthLine: 'Last 4 breaks here: 3 not worth it' })
  assert.deepEqual(all, ['Next: the methods paragraph', 'Lab 3 is due Thursday', 'Your 4 pm block starts in 25 min'])
  const second = cardLines({ task, nextStep: 'the methods paragraph', tasks: [task, next], today: '2026-12-22', nowMin: 15 * 60 + 35, visitNo: 4, usedMin: 42, worthLine: 'Last 4 breaks here: 3 not worth it' })
  assert.deepEqual(second, ['Next: the methods paragraph', '4th visit past your limit, 42m used today', 'Last 4 breaks here: 3 not worth it'])
})

test('your goal comes first on every visit, and the other lines take turns under it', () => {
  const task = { id: 'a', title: 'Lab 3', due: '2026-12-24' }
  const at = (visitNo) => cardLines({ goal: 'Finish CS50, 12 days left', task, nextStep: 'the methods paragraph', tasks: [task], today: '2026-12-22', nowMin: 600, visitNo, usedMin: 42, worthLine: null })
  assert.deepEqual(at(1), ['Your goal: Finish CS50, 12 days left', 'Next: the methods paragraph', 'Lab 3 is due Thursday'])
  assert.deepEqual(at(2), ['Your goal: Finish CS50, 12 days left', 'Lab 3 is due Thursday', '2nd visit past your limit, 42m used today'])
})

test('next block wording: half hours, an hour or more away, and not past three hours', () => {
  const line = (start, nowMin) => cardLines({ task: null, nextStep: null, tasks: [{ id: 'b', title: 'Gym', day: '2026-12-22', start, estimate: 60 }], today: '2026-12-22', nowMin, visitNo: 1, usedMin: 0, worthLine: null })
  assert.deepEqual(line('16:30', 15 * 60), ['Your 4:30 pm block starts in 1h 30m', '1st visit past your limit, 0m used today'])
  assert.deepEqual(line('09:00', 8 * 60 + 50), ['Your 9 am block starts in 10 min', '1st visit past your limit, 0m used today'])
  assert.deepEqual(line('20:00', 15 * 60), ['1st visit past your limit, 0m used today'])
})

test('visit numbers read as ordinals', () => {
  const visit = (visitNo) => cardLines({ task: null, nextStep: null, tasks: [], today: '2026-12-22', nowMin: 600, visitNo, usedMin: 5, worthLine: null })[0]
  assert.equal(visit(2), '2nd visit past your limit, 5m used today')
  assert.equal(visit(3), '3rd visit past your limit, 5m used today')
  assert.equal(visit(11), '11th visit past your limit, 5m used today')
  assert.equal(visit(22), '22nd visit past your limit, 5m used today')
})

test('deadline wording', () => {
  const dl = (due) => cardLines({ task: { id: 'a', title: 'Lab 3', due }, nextStep: null, tasks: [], today: '2026-12-22', nowMin: 600, visitNo: 1, usedMin: 0, worthLine: null })[0]
  assert.equal(dl('2026-12-22'), 'Lab 3 is due today')
  assert.equal(dl('2026-12-23'), 'Lab 3 is due tomorrow')
  assert.equal(dl('2026-12-24'), 'Lab 3 is due Thursday')
  assert.equal(dl('2026-12-31'), 'Lab 3 is due in 9 days')
  assert.equal(dl('2026-12-20'), 'Lab 3 is overdue')
})

test('next steps belong to today', () => {
  const s = setNextStep({ day: '2026-12-21', byTask: { a: 'old' } }, '2026-12-22', 'a', 'intro')
  assert.equal(nextStepFor(s, '2026-12-22', 'a'), 'intro')
  assert.equal(nextStepFor(s, '2026-12-23', 'a'), null)
  assert.equal(nextStepFor(setNextStep(null, '2026-12-22', 'b', 'x'), '2026-12-22', 'a'), null)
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
