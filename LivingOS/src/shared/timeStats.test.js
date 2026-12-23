// The Time page's numbers: ranges, focus blocks, your usual, days on track, patterns. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyDay } from './store.js'
import {
  beforeLine,
  bestDay,
  blockSpread,
  dayHours,
  dayInsight,
  dayPlan,
  difference,
  focusBlocks,
  focusWindows,
  heatLevel,
  joinSegs,
  kindsWithin,
  onTrack,
  rangeInsight,
  rangeKeys,
  rangeTitle,
  shiftAnchor,
  summarize,
  taskRows,
  usualFocus,
  usualKeys,
  weekdayAverages,
  weeksOf,
} from './timeStats.js'

const H = 3600
const M = 60
const rec = (segs, more = {}) => ({ ...emptyDay(), segs, ...more })

test('a range covers its day, Monday-first week, month or year', () => {
  assert.deepEqual(rangeKeys('day', '2026-12-22'), ['2026-12-22'])
  const week = rangeKeys('week', '2026-12-22') // a Tuesday
  assert.equal(week[0], '2026-12-21')
  assert.equal(week[6], '2026-12-27')
  const month = rangeKeys('month', '2026-02-14')
  assert.equal(month.length, 28)
  assert.deepEqual([month[0], month.at(-1)], ['2026-02-01', '2026-02-28'])
  const year = rangeKeys('year', '2028-06-01')
  assert.equal(year.length, 366)
  assert.deepEqual([year[0], year.at(-1)], ['2028-01-01', '2028-12-31'])
})

test('arrows move by a range; a month or year lands on its first day', () => {
  assert.equal(shiftAnchor('day', '2026-12-31', 1), '2027-01-01')
  assert.equal(shiftAnchor('week', '2026-12-22', -1), '2026-12-15')
  assert.equal(shiftAnchor('month', '2026-01-31', 1), '2026-02-01')
  assert.equal(shiftAnchor('month', '2026-01-15', -1), '2025-12-01')
  assert.equal(shiftAnchor('year', '2026-12-22', 1), '2027-01-01')
})

test('titles name the range, with the year only outside the current one', () => {
  assert.match(rangeTitle('day', '2026-12-22', '2026-12-22'), /^Tuesday,? 22 December$/)
  assert.match(rangeTitle('day', '2025-12-22', '2026-12-22'), /2025/)
  assert.equal(rangeTitle('week', '2026-12-22', '2026-12-22'), '21 – 27 December')
  assert.match(rangeTitle('week', '2026-12-30', '2026-12-30'), /^28 Dec – 3 Jan 2027$/)
  assert.equal(rangeTitle('month', '2026-12-05', '2026-12-22'), 'December 2026')
  assert.equal(rangeTitle('year', '2026-12-05', '2026-12-22'), '2026')
})

test('a month splits into Monday-first weeks, blank outside it', () => {
  const weeks = weeksOf('month', '2026-12-01') // 1 December 2026 is a Tuesday
  assert.equal(weeks[0][0], null)
  assert.equal(weeks[0][1], '2026-12-01')
  assert.ok(weeks.every((w) => w.length === 7))
  assert.equal(weeks.flat().filter(Boolean).length, 31)
})

test('kinds add up inside a window', () => {
  const segs = [[0, 100, 'f'], [100, 160, 'm'], [160, 200, 'd'], [200, 300, 'n']]
  assert.deepEqual(kindsWithin(segs), { f: 100, m: 60, d: 40, n: 100 })
  assert.deepEqual(kindsWithin(segs, 50, 180), { f: 50, m: 60, d: 20, n: 0 })
})

test('a day is on track within budget with every planned task done; no data is neither', () => {
  const tasks = [
    { id: 'a', day: '2026-12-22', start: '09:00', done: true, estimate: 60, priority: 1 },
    { id: 'b', day: '2026-12-22', start: '10:00', done: false, estimate: 30, priority: 3 },
    { id: 'c', day: '2026-12-23', start: '09:00', done: false },
  ]
  const plan = dayPlan(tasks, '2026-12-22')
  assert.deepEqual(plan, { count: 2, done: 1, top: 1, topDone: 1, planned: 90 * M })
  const day = rec([[0, H, 'f'], [H, H + 20 * M, 'd']])
  assert.equal(onTrack(day, plan, 30 * M), false)
  assert.equal(onTrack(day, { ...plan, done: 2 }, 30 * M), true)
  assert.equal(onTrack(day, { ...plan, done: 2 }, 10 * M), false)
  assert.equal(onTrack(null, plan, 30 * M), null)
  assert.equal(onTrack(rec([]), plan, 30 * M), null)
})

test('focus blocks: 15 minutes or more, short breaks only, mostly productive', () => {
  // 20 min of work with a 3 min distraction in it: one block.
  assert.deepEqual(focusBlocks([[0, 600, 'f'], [600, 780, 'd'], [780, 1380, 'f']]), [{ start: 0, end: 1380, focus: 1200 }])
  // A 6 min break splits it, and 10 minutes on either side is too short.
  assert.deepEqual(focusBlocks([[0, 600, 'f'], [960, 1560, 'f']]), [])
  // Time added by you counts.
  assert.equal(focusBlocks([[0, 1000, 'm']]).length, 1)
  // Many short breaks: under 75% productive, not a block.
  const choppy = []
  for (let t = 0; t < 3600; t += 840) choppy.push([t, t + 560, 'f'])
  assert.deepEqual(focusBlocks(choppy), [])
})

test('blocks spread over lengths', () => {
  const blocks = [{ start: 0, end: 20 * M }, { start: 0, end: 45 * M }, { start: 0, end: 50 * M }, { start: 0, end: 2 * H }]
  assert.deepEqual(blockSpread(blocks).map((b) => b.count), [1, 2, 0, 1])
})

test('segments of a kind join for drawing when nearly touching', () => {
  assert.deepEqual(joinSegs([[100, 200, 'f'], [0, 90, 'f'], [280, 300, 'f'], [300, 400, 'd']]), [[0, 200, 'f'], [280, 300, 'f'], [300, 400, 'd']])
})

test("the timeline spans your day, widened for work and blocks outside it, not other browsing", () => {
  const day = { dayStart: '08:00', dayEnd: '22:00' }
  assert.deepEqual(dayHours([], [], day), { first: 8, last: 22 })
  assert.deepEqual(dayHours([[6.5 * H, 7 * H, 'f'], [23 * H, 23.2 * H, 'n']], [{ start: 22 * 60, end: 23 * 60 + 30 }], day), { first: 6, last: 24 })
})

test('a range sums its days, counts days on track and keeps no-data days out of it', () => {
  const tasks = [{ id: 't', day: '2026-12-21', start: '09:00', done: true, estimate: 60 }]
  const days = [
    { key: '2026-12-21', record: rec([[0, H, 'f'], [H, H + 600, 'm'], [2 * H, 2 * H + 300, 'd']], { sites: { 'a.com': 100 }, tasks: { t: 4200 }, gate: { visits: 3, back: 1 } }) },
    { key: '2026-12-22', record: null },
  ]
  const s = summarize(days, tasks, 30 * M)
  assert.equal(s.focus, H + 600)
  assert.equal(s.byYou, 600)
  assert.equal(s.distracted, 300)
  assert.equal(s.gate.visits, 3)
  assert.equal(s.gate.back, 1)
  assert.equal(s.plan.planned, H)
  assert.deepEqual([s.onTrack, s.dataDays, s.days], [1, 1, 2])
  assert.equal(s.budget, 30 * M) // the tracked day's budget, not the empty one's
  assert.equal(s.blocks.length, 1)
  assert.equal(summarize([{ key: '2026-12-22', record: null }], tasks, 30 * M).budget, 30 * M) // a day always has its budget
})

test("a repeated task's sessions make one row; time on a task planned elsewhere still counts", () => {
  const tasks = [
    { id: 's1', series: 's1', title: 'Lecture notes', day: '2026-12-21', start: '09:00', estimate: 60, done: true },
    { id: 's2', series: 's1', title: 'Lecture notes', day: '2026-12-22', start: '09:00', estimate: 60, done: false },
    { id: 'e', title: 'Essay', day: '2026-12-22', start: '12:00', estimate: 30, done: true },
    { id: 'old', title: 'Old', day: '2026-12-01', start: '09:00', estimate: 30, done: true },
    { id: 'next', title: 'Next', day: '2026-12-29', start: '09:00', estimate: 30, done: false },
  ]
  const rows = taskRows(tasks, ['2026-12-21', '2026-12-22'], { s1: 1800, s2: 2400, old: 600 })
  assert.deepEqual(
    rows.map((r) => [r.id, r.sessions, r.planned, r.actual, r.done]),
    [
      ['s1', 2, 2 * H, 4200, false],
      ['old', 0, 0, 600, true],
      ['e', 1, 30 * M, 0, true],
    ],
  )
})

test('your usual is the same weekday over four weeks, up to the same time, skipping empty days', () => {
  const key = '2026-12-22'
  const [w1, w2, w3] = usualKeys(key)
  assert.equal(w1, '2026-12-15')
  const records = new Map([
    [w1, rec([[9 * H, 11 * H, 'f']])],
    [w2, rec([[9 * H, 10 * H, 'f'], [15 * H, 16 * H, 'f']])],
    [w3, rec([])],
  ])
  assert.deepEqual(usualFocus(records, key, 12 * H), { seconds: 1.5 * H, days: 2 })
  assert.deepEqual(usualFocus(records, key), { seconds: 2 * H, days: 2 })
  assert.equal(usualFocus(new Map([[w1, rec([[0, H, 'f']])]]), key), null)
})

test('differences under 10 minutes read as about the same', () => {
  assert.equal(difference(3 * H, 2 * H), '1h more')
  assert.equal(difference(H, H + 25 * M), '25m less')
  assert.equal(difference(H, H + 5 * M), null)
})

test('the day line compares to your usual, else to the plan', () => {
  const usual = { seconds: H, days: 3 }
  assert.equal(dayInsight({ key: '2026-12-22', focus: 2 * H, usual, live: true, planned: 0 }), '1h more productive time than a usual Tuesday by now')
  assert.equal(dayInsight({ key: '2026-12-22', focus: H + 120, usual, live: false, planned: 0 }), 'About as productive as a usual Tuesday')
  assert.equal(dayInsight({ key: '2026-12-22', focus: 2 * H, usual: null, live: false, planned: H }), 'Planned time reached, 2h productive')
  assert.equal(dayInsight({ key: '2026-12-22', focus: 20 * M, usual: null, live: true, planned: H }), '40m of planned time to go')
  assert.equal(dayInsight({ key: '2026-12-22', focus: 20 * M, usual: null, live: false, planned: 0 }), null)
})

test('week, month and year lines name the best day or month', () => {
  const days = [
    { key: '2026-12-21', focus: H },
    { key: '2026-12-22', focus: 3 * H },
    { key: '2026-12-23', focus: 0 },
  ]
  assert.equal(bestDay(days).key, '2026-12-22')
  assert.equal(bestDay([{ key: '2026-12-21', focus: H }]), null)
  assert.equal(rangeInsight('week', days), 'Best day Tuesday, 3h productive')
  assert.match(rangeInsight('month', days), /^Productive on 2 of 3 days, most on Tuesday,? 22 December$/)
  assert.equal(rangeInsight('year', [{ key: '2026-11-03', focus: H }, ...days]), 'Best month December, 4h productive')
})

test('calendar levels step up at 30m, 1h, 2h and 4h', () => {
  assert.deepEqual([0, 60, 1800, 3600, 7199, 7200, 14400].map(heatLevel), [0, 1, 2, 3, 3, 4, 5])
})

test('focus windows give each two hours its productive share and pick the best', () => {
  const day = rec([[8 * H, 10 * H, 'f'], [10 * H, 11 * H, 'd'], [11 * H, 12 * H, 'f']])
  const { days, windows, best } = focusWindows([day, null, rec([])], { dayStart: '08:00', dayEnd: '13:00' })
  assert.equal(days, 1)
  assert.deepEqual(windows.map((w) => [w.from, w.share]), [[8, 1], [10, 0.5], [12, 0]])
  assert.equal(best.from, 8)
})

test('weekday averages count only tracked days', () => {
  const days = [
    { key: '2026-12-21', record: rec([[0, H, 'f']]) },
    { key: '2026-12-14', record: rec([[0, 3 * H, 'f']]) },
    { key: '2026-12-07', record: null },
    { key: '2026-12-22', record: rec([[0, H, 'd']]) },
  ]
  const avg = weekdayAverages(days)
  assert.deepEqual([avg[0].n, avg[0].avg], [2, 2 * H])
  assert.deepEqual([avg[1].n, avg[1].avg], [1, 0])
  assert.equal(avg[6].n, 0)
})

test('distraction a day against what you guessed before LivingOS, from 3 tracked days', () => {
  const day = (sec) => ({ key: 'k', record: rec([[0, H, 'f'], [H, H + sec, 'd']]) })
  const none = { key: 'k', record: null }
  assert.equal(beforeLine([day(40 * M), day(50 * M), none, day(30 * M)], 180), 'Distracted 40m a day, against the 3h you guessed before LivingOS')
  assert.equal(beforeLine([day(40 * M), day(50 * M)], 180), null)
  assert.equal(beforeLine([day(40 * M), day(50 * M), day(30 * M)], null), null)
})

test('an untimed task left open counts against no day; done, it counts on the day it was done', () => {
  const t = { id: 'u', day: '2026-12-21', start: null, estimate: 60, priority: 3, done: false }
  assert.equal(dayPlan([t], '2026-12-21').count, 0)
  assert.deepEqual(taskRows([t], ['2026-12-21'], {}), [])
  const done = { ...t, done: true, doneAt: new Date(2026, 11, 23, 15).getTime() }
  assert.deepEqual(['2026-12-21', '2026-12-23'].map((k) => dayPlan([done], k).done), [0, 1])
})
