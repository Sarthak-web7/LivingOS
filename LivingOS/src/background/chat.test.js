// The overlay's chat against a stand-in Chrome, with Gemini and the timer stubbed. Run with: npm test
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from '../shared/dates.js'
import { newTask } from '../shared/tasks.js'
import { say, turns, undo } from './chat.js'
import { fakeChrome } from './fake-chrome.js'

const T0 = new Date(2026, 11, 23, 12, 40).getTime()
const TODAY = dayKey(T0)
const realNow = Date.now

beforeEach(async () => {
  Date.now = () => T0
  globalThis.chrome = fakeChrome()
  await chrome.storage.local.set({ tasks: [newTask({ id: 'maths', title: 'RD Sharma', day: TODAY, start: '12:30', estimate: 60 })] })
})
afterEach(() => {
  Date.now = realNow
})

const get = async (k) => (await chrome.storage.local.get(k))[k]
const pick = (actions, reply = '') => async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ actions, reply }) }] } }] })
const tell = (text, ask, timer = async () => {}) => say({ text }, { ask, ready: () => true, timer })

test('later moves the task, rests the drift check, and Undo puts it back', async () => {
  await chrome.storage.local.set({ inbox: { items: [{ id: 'drift:1', kind: 'drift', day: TODAY, open: true }], lastInterrupt: 0 } })
  const r = await tell('too sleepy, later', pick([{ do: 'later', task: 't1' }]))
  assert.deepEqual(r.turns.map((t) => [t.who, t.text, t.undo]), [['me', 'too sleepy, later', false], ['it', 'Moved RD Sharma to 13:45.', true]])
  assert.equal((await get('tasks'))[0].start, '13:45')
  assert.equal((await get('driftClock')).quietUntil, T0 + 1_800_000)
  assert.equal((await get('inbox')).items[0].answer, 'break')
  const u = await undo({ id: r.turns[1].id })
  assert.equal((await get('tasks'))[0].start, '12:30')
  assert.deepEqual([u.turns[1].undone, u.turns[1].undo], [true, false])
})

test('Undo leaves alone what you changed since, and takes away what was added', async () => {
  const r = await tell('add an essay', pick([{ do: 'add', title: 'Essay' }, { do: 'length', task: 't1', minutes: 30 }]))
  const tasks = await get('tasks')
  assert.equal(tasks.length, 2)
  await chrome.storage.local.set({ tasks: tasks.map((t) => (t.id === 'maths' ? { ...t, notes: 'ch 3' } : t)) })
  await undo({ id: r.turns[1].id })
  const [maths, ...rest] = await get('tasks')
  assert.deepEqual([maths.estimate, maths.notes, rest.length], [60, 'ch 3', 0])
})

test('no answer and no key change nothing and say so', async () => {
  const off = await tell('later', async () => null)
  assert.match(off.turns[1].text, /couldn't reach Gemini/)
  const none = await say({ text: 'later' }, { ask: async () => assert.fail('asked'), ready: () => false })
  assert.match(none.turns.at(-1).text, /Gemini key/)
  assert.equal((await get('tasks'))[0].start, '12:30')
})

test("Gemini's own words show only when nothing was picked", async () => {
  const r = await tell('unblock youtube', pick([], "I can't open sites."))
  assert.deepEqual([r.turns[1].text, r.turns[1].undo], ["I can't open sites.", false])
  const both = await tell('later', pick([{ do: 'later', task: 't1' }], 'All moved to 9!'))
  assert.equal(both.turns.at(-1).text, 'Moved RD Sharma to 13:45.')
})

test('a task on the timer: putting it off stops the timer', async () => {
  await chrome.storage.local.set({ timer: { taskId: 'maths', startedAt: T0, runningSince: T0 } })
  const ops = []
  await tell("leave it there, I'll do it later", pick([{ do: 'keep', task: 't1' }]), async (...a) => ops.push(a))
  assert.deepEqual(ops, [['stop']])
  assert.equal((await get('tasks'))[0].later, `${TODAY} 12:30`)
})

test('the next message carries the last ones, and an empty one is not sent', async () => {
  await tell('later', pick([], 'Which one?'))
  let sent
  await tell('the maths', async (body) => ((sent = body), pick([], 'ok')()))
  assert.match(sent.contents[0].parts[0].text, /Student: later\nApp: Which one\?\n\nStudent: the maths/)
  await say({ text: '  ' }, { ask: async () => assert.fail('asked'), ready: () => true })
  assert.equal((await turns()).turns.length, 4)
})
