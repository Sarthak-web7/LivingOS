// Productive seconds in a day, and the running timer shown before it is written. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byYouSeconds, emptyDay, liveDay, productiveSeconds, taskToday, timerElapsed } from './store.js'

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

test("a task's time today stacks: earlier sessions, its sites and the timer running now", () => {
  const day = { ...emptyDay(), tasks: { read: 600, ml: 1200 }, byYou: { read: 600 } } // 10 min of timer earlier
  const timer = { taskId: 'read', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 } // a new timer, at 0:00
  assert.equal(timerElapsed(timer, T0 + 30_000), 30, 'the session alone')
  assert.equal(taskToday(day, timer, 'read', T0 + 30_000), 630, 'the task: 10 min before plus this session')
  assert.equal(taskToday(day, timer, 'ml', T0 + 30_000), 1200, 'another task: its own, without the timer')
  assert.equal(taskToday(day, null, 'none', T0), 0)
})
