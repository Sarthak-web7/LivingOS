// Upgrading from focus mode: a running session is written, then forgotten. Run with: npm test
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fakeChrome } from './fake-chrome.js'
import { endFocusMode } from './migrate.js'

const T0 = new Date(2026, 11, 22, 10, 0).getTime()
const min = (n) => n * 60_000
beforeEach(() => { globalThis.chrome = fakeChrome() })

test('a running focus session is written as before, then forgotten', async () => {
  await chrome.storage.local.set({ focus: { taskId: 'ml', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 + min(5) - 10_000 }, session: { host: 'x.org', startedAt: T0 } })
  await endFocusMode(T0 + min(5))
  const r = await chrome.storage.local.get(null)
  assert.equal(r['day:2026-12-22'].tasks.ml, 300)
  assert.equal(r.taskTime.ml, 300)
  assert.ok(!('focus' in r) && !('session' in r))
})

test('a session not seen for a while stops at the last sighting plus 30 s', async () => {
  await chrome.storage.local.set({ focus: { taskId: 'ml', startedAt: T0, accMs: 0, runningSince: T0, lastSeen: T0 + min(1) } })
  await endFocusMode(T0 + min(30))
  const r = await chrome.storage.local.get('day:2026-12-22')
  assert.equal(r['day:2026-12-22'].tasks.ml, 90)
})

test('nothing running: the keys go, nothing is written', async () => {
  await chrome.storage.local.set({ focus: null })
  await endFocusMode(T0)
  const r = await chrome.storage.local.get(null)
  assert.ok(!Object.keys(r).some((k) => k.startsWith('day:')))
  assert.ok(!('focus' in r))
})
