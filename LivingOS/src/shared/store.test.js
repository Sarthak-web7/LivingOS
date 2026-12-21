// Productive seconds in a day, and the running timer shown before it is written. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byYouSeconds, emptyDay, liveDay, productiveSeconds, timerElapsed } from './store.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()

test('productive is measured plus added by you', () => {
  const day = { ...emptyDay(), segs: [[0, 60, 'f'], [60, 100, 'm'], [100, 200, 'd'], [200, 300, 'n']] }
  assert.equal(productiveSeconds(day), 100)
  assert.equal(byYouSeconds(day), 40)
})

test('a running timer shows in the day before it is written', () => {
  const timer = { taskId: 'essay', startedAt: T0, accMs: 60_000, runningSince: T0, lastSeen: T0 }
  assert.equal(timerElapsed(timer, T0 + 30_000), 90)
  const day = liveDay(emptyDay(), timer, T0 + 30_000)
  assert.deepEqual(day.segs, [[36000, 36030, 'm']])
  assert.deepEqual([day.tasks.essay, day.byYou.essay], [30, 30])
  assert.equal(liveDay(emptyDay(), { ...timer, runningSince: null }, T0).segs.length, 0)
})
