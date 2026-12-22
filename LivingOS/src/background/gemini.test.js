// The video check against a stand-in Chrome, with Gemini stubbed: cache, counters, the fallback, the override.
// Run with: npm test
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { dayKey } from '../shared/dates.js'
import { fakeChrome } from './fake-chrome.js'
import { checkVideo, generate, overrideVideo } from './gemini.js'

const T0 = new Date().setHours(10, 0, 0, 0) // today: logGate writes under the real date, not the stubbed clock
const TODAY = dayKey(T0)
const realNow = Date.now

beforeEach(() => {
  Date.now = () => T0
  globalThis.chrome = fakeChrome()
})

afterEach(() => {
  Date.now = realNow
})

const get = async (k) => (await chrome.storage.local.get(k))[k]
const gate = async () => (await get(`day:${TODAY}`))?.gate ?? {}
const lab = { id: 'lab', title: 'Lab 3', notes: 'Titration write-up', day: TODAY, done: false, sites: [], helpers: [] }
const answer = (related, reason) => async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ related, reason }) }] } }] })
const video = { taskId: 'lab', videoId: 'abc', title: 'Lofi beats to study to', channel: 'Lofi Girl' }

test('an unrelated video is cached and counted as checked and blocked', async () => {
  await chrome.storage.local.set({ tasks: [lab] })
  let asked
  const r = await checkVideo(video, { ask: async (body) => ((asked = body), answer(false, 'A music stream')()) })
  assert.deepEqual(r, { verdict: 'unrelated', reason: 'A music stream' })
  assert.ok(JSON.stringify(asked).includes('Lab 3'))
  const [entry] = await get('videoChecks')
  assert.deepEqual([entry.taskId, entry.videoId, entry.related, entry.at], ['lab', 'abc', false, T0])
  assert.deepEqual([(await gate()).checked, (await gate()).blocked], [1, 1])
})

test('a video seen before for this task is not asked again', async () => {
  await chrome.storage.local.set({ tasks: [lab], videoChecks: [{ taskId: 'lab', videoId: 'abc', related: true, reason: 'Titration demo', at: T0 - 1000 }] })
  const r = await checkVideo(video, { ask: async () => assert.fail('asked again') })
  assert.deepEqual(r, { verdict: 'related', reason: 'Titration demo' })
})

test("no answer (no key, offline, a timeout) is unknown, asks you, and isn't cached", async () => {
  await chrome.storage.local.set({ tasks: [lab] })
  assert.deepEqual(await checkVideo(video, { ask: async () => null }), { verdict: 'unknown', reason: '' })
  assert.equal(await get('videoChecks'), undefined)
  assert.equal((await gate()).askedYou, 1)
  assert.equal((await gate()).checked ?? 0, 0)
})

test('a task that is gone, or a video with no title yet, is unknown without asking Gemini', async () => {
  await chrome.storage.local.set({ tasks: [lab] })
  const never = async () => assert.fail('asked')
  assert.equal((await checkVideo({ ...video, taskId: 'gone' }, { ask: never })).verdict, 'unknown')
  assert.equal((await checkVideo({ ...video, title: '' }, { ask: never })).verdict, 'unknown')
})

test('the next step typed at the gate goes with the task', async () => {
  await chrome.storage.local.set({ tasks: [lab], nextSteps: { day: TODAY, byTask: { lab: 'the methods section' } } })
  let asked
  await checkVideo(video, { ask: async (body) => ((asked = body), answer(true, 'Fits')()) })
  assert.ok(JSON.stringify(asked).includes('the methods section'))
})

test('"It\'s for Lab 3" marks the video related for this task with your reason, and counts it', async () => {
  await chrome.storage.local.set({ tasks: [lab], videoChecks: [{ taskId: 'lab', videoId: 'abc', related: false, reason: 'A music stream', at: T0 - 1000 }] })
  await overrideVideo({ taskId: 'lab', videoId: 'abc', why: 'the lab plays this during titration' })
  const [entry] = await get('videoChecks')
  assert.deepEqual([entry.related, entry.why, entry.reason], [true, 'the lab plays this during titration', 'A music stream'])
  assert.equal((await gate()).overrides, 1)
  assert.equal((await checkVideo(video, { ask: async () => assert.fail('asked') })).verdict, 'related')
})

test('with no key, generate answers null without a network call', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => assert.fail('fetched')
  try {
    assert.equal(await generate({}), null)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('generate asks the lite model, fast enough for the 4 s limit', async () => {
  const realFetch = globalThis.fetch
  let url
  globalThis.fetch = async (u) => ((url = u), { ok: true, json: async () => ({ candidates: [] }) })
  try {
    assert.deepEqual(await generate({}, { key: 'k' }), { candidates: [] })
    assert.match(url, /\/models\/gemini-flash-lite-latest:generateContent\?key=k$/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('generate gives up at the timeout, and on an error answer', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = (u, { signal }) => new Promise((_, fail) => signal.addEventListener('abort', () => fail(new Error('aborted'))))
  try {
    const t0 = realNow()
    assert.equal(await generate({}, { key: 'k', timeoutMs: 50 }), null)
    assert.ok(realNow() - t0 < 1000)
    globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) })
    assert.equal(await generate({}, { key: 'k' }), null)
  } finally {
    globalThis.fetch = realFetch
  }
})
