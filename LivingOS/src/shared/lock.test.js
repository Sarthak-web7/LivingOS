// Locked blocks: while one runs today, its sites stay shut and the block can't be undone. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lockHolds, lockedNow, lockRefusal, lockText, nextLockStartMin, passesToEnd } from './lock.js'

const t = { id: 'L', day: '2026-12-22', start: '10:00', estimate: 60, locked: true }

test('the lock holds only during its block today', () => {
  assert.equal(lockHolds(t, '2026-12-22', 9 * 60 + 59), false)
  assert.equal(lockHolds(t, '2026-12-22', 10 * 60), true)
  assert.equal(lockHolds(t, '2026-12-22', 11 * 60), false)
  assert.equal(lockHolds({ ...t, locked: false }, '2026-12-22', 10 * 60 + 30), false)
  assert.equal(lockHolds(t, '2026-12-23', 10 * 60 + 30), false)
})

test('a done task keeps its lock until the block ends', () => {
  assert.equal(lockedNow([{ ...t, done: true }], '2026-12-22', 630)?.id, t.id)
  assert.equal(lockedNow([{ ...t, locked: false }], '2026-12-22', 630), null)
})

test('mid-block, moving, shortening, unlocking and deleting are refused; done and notes are not', () => {
  for (const patch of [{ start: '12:00' }, { day: '2026-12-23' }, { estimate: 30 }, { locked: false }])
    assert.deepEqual(lockRefusal(t, patch, '2026-12-22', 630), { reason: 'locked', until: 660 }, JSON.stringify(patch))
  assert.equal(lockRefusal(t, { done: true, doneAt: 1 }, '2026-12-22', 630), null)
  assert.equal(lockRefusal(t, { notes: 'x' }, '2026-12-22', 630), null)
})

test('a dialog save that repeats the same time is not a change', () => {
  assert.equal(lockRefusal(t, { title: 'Lab 3', day: '2026-12-22', start: '10:00', estimate: 60, locked: true }, '2026-12-22', 630), null)
})

test('making a locked block longer is allowed: it only makes it stricter', () => {
  assert.equal(lockRefusal(t, { estimate: 90 }, '2026-12-22', 630), null)
})

test('before the block starts, everything is allowed', () => {
  assert.equal(lockRefusal(t, { start: '12:00' }, '2026-12-22', 9 * 60), null)
  assert.equal(lockRefusal(t, { locked: false }, '2026-12-22', 9 * 60), null)
})

test('the next locked start today', () => {
  assert.equal(nextLockStartMin([t], '2026-12-22', 9 * 60), 600)
  assert.equal(nextLockStartMin([t], '2026-12-22', 630), null)
  assert.equal(nextLockStartMin([t, { ...t, id: 'M', start: '14:00' }, { ...t, id: 'N', start: '12:00' }], '2026-12-22', 630), 720)
  assert.equal(nextLockStartMin([{ ...t, locked: false }], '2026-12-22', 9 * 60), null)
  assert.equal(nextLockStartMin([t], '2026-12-21', 9 * 60), null)
})

test('a lock ends the passes live when it was first seen, except its own task pass', () => {
  const passes = {
    'youtube.com': { start: 100, method: 'task', taskId: t.id },
    'instagram.com': { start: 100, method: 'boss' },
    'reddit.com': { start: 900, method: 'emergency' },
  }
  assert.deepEqual(passesToEnd(passes, t, 500), ['instagram.com'])
  assert.deepEqual(passesToEnd({ 'x.com': { start: 100, method: 'task', taskId: 'other' } }, t, 500), ['x.com'])
})

test('a refusal says until when, on the clock', () => {
  assert.equal(lockText({ reason: 'locked', until: 660 }), 'Locked until 11:00. You can change it after.')
  assert.equal(lockText({ reason: 'locked', until: 14 * 60 + 30 }), 'Locked until 14:30. You can change it after.')
})
