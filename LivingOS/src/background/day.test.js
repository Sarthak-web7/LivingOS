// Writing counted time into day records. Run with: npm test
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from './fake-chrome.js'
import { addSegment, splitAtMidnight, writeSpans } from './day.js'
import { emptyDay } from '../shared/store.js'

const at = (d, h, m, s = 0) => new Date(2026, 11, d, h, m, s).getTime()
beforeEach(() => { globalThis.chrome = fakeChrome() })

test('a span across midnight is cut into two', () => {
  assert.deepEqual(splitAtMidnight(at(22, 23, 59, 30), at(23, 0, 0, 30)), [[at(22, 23, 59, 30), at(23, 0, 0, 0)], [at(23, 0, 0, 0), at(23, 0, 0, 30)]])
})

test('segments are placed by their start; touching ones of a kind merge; an earlier one written late stands alone', () => {
  const day = emptyDay()
  assert.equal(addSegment(day, at(22, 10, 0), at(22, 10, 1), 'f'), 60)
  addSegment(day, at(22, 10, 1), at(22, 10, 2), 'f')
  addSegment(day, at(22, 9, 0), at(22, 9, 5), 'f')
  assert.deepEqual(day.segs, [[36000, 36120, 'f'], [32400, 32700, 'f']])
  addSegment(day, at(22, 23, 59), at(23, 0, 0), 'n')
  assert.deepEqual(day.segs.at(-1), [86340, 86400, 'n'])
})

test('productive spans add to the task, its all-time total and its last-worked time; added-by-you also to byYou', async () => {
  await writeSpans([{ from: at(22, 10, 0), to: at(22, 10, 2), kind: 'f', taskId: 'ml' }, { from: at(22, 11, 0), to: at(22, 11, 1), kind: 'm', taskId: 'ml' }], [{ from: at(22, 10, 0), to: at(22, 10, 2), host: 'coursera.org' }])
  const r = await chrome.storage.local.get(['day:2026-12-22', 'taskTime', 'lastWorked'])
  assert.equal(r['day:2026-12-22'].tasks.ml, 180)
  assert.equal(r['day:2026-12-22'].byYou.ml, 60)
  assert.equal(r['day:2026-12-22'].sites['coursera.org'], 120)
  assert.equal(r.taskTime.ml, 180)
  assert.equal(r.lastWorked.ml, at(22, 11, 1))
})

test('a span that crosses midnight lands in both days', async () => {
  await writeSpans([{ from: at(22, 23, 59), to: at(23, 0, 1), kind: 'f', taskId: 'ml' }], [])
  const r = await chrome.storage.local.get(['day:2026-12-22', 'day:2026-12-23'])
  assert.equal(r['day:2026-12-22'].tasks.ml, 60)
  assert.equal(r['day:2026-12-23'].tasks.ml, 60)
})

test('steps a fraction of a second apart add up to the time they cover, everywhere', async () => {
  const t0 = at(22, 10, 0) + 300
  for (const gap of [400, 700]) {
    globalThis.chrome = fakeChrome()
    for (let t = t0; t < t0 + 60_000; t += gap) {
      const to = Math.min(t + gap, t0 + 60_000)
      await writeSpans([{ from: t, to, kind: 'f', taskId: 'ml' }], [{ from: t, to, host: 'coursera.org' }])
    }
    const day = (await chrome.storage.local.get('day:2026-12-22'))['day:2026-12-22']
    assert.equal(day.tasks.ml, 60, `ticks every ${gap} ms`)
    assert.equal(day.sites['coursera.org'], 60)
    assert.equal(day.segs.reduce((n, [a, b]) => n + b - a, 0), 60)
  }
})
