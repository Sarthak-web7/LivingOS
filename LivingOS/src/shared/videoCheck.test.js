// Asking Gemini whether a video fits the task: the request, reading the answer, the cache. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cacheAdd, cacheFind, readVerdict, videoRequest } from './videoCheck.js'

test('a well-formed answer is read', () => {
  const r = { candidates: [{ content: { parts: [{ text: '{"related":false,"reason":"A music video"}' }] } }] }
  assert.deepEqual(readVerdict(r), { related: false, reason: 'A music video' })
})

test('anything else is no verdict', () => {
  for (const r of [null, {}, { candidates: [] }, { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ content: { parts: [{ text: 'not json' }] } }] },
    { candidates: [{ content: { parts: [{ text: '{"related":"yes"}' }] } }] }])
    assert.equal(readVerdict(r), null)
})

test('the reason is cut to 100 characters', () => {
  const r = { candidates: [{ content: { parts: [{ text: JSON.stringify({ related: true, reason: 'y'.repeat(150) }) }] } }] }
  assert.equal(readVerdict(r).reason.length, 100)
})

test('the request carries the task and the video', () => {
  const body = videoRequest({ task: { title: 'Lab 3', notes: 'x'.repeat(400) }, nextStep: 'methods', title: 'Titration basics', channel: 'ChemLab' })
  const text = JSON.stringify(body)
  for (const s of ['Lab 3', 'methods', 'Titration basics', 'ChemLab']) assert.ok(text.includes(s))
  assert.ok(!text.includes('x'.repeat(301)))
  assert.equal(body.generationConfig.responseMimeType, 'application/json')
  assert.deepEqual(body.generationConfig.responseSchema.required, ['related', 'reason'])
})

test('the cache keeps 300 entries for 7 days', () => {
  let c = []
  for (let i = 0; i < 305; i++) c = cacheAdd(c, { taskId: 'a', videoId: `v${i}`, related: true, reason: '', at: i }, 1000)
  assert.equal(c.length, 300)
  assert.equal(cacheFind(c, 'a', 'v304', 1000).videoId, 'v304')
  assert.equal(cacheFind(c, 'a', 'v304', 1000 + 8 * 86_400_000), null)
})

test('a video is cached per task, and adding it again replaces the old answer', () => {
  let c = cacheAdd([], { taskId: 'a', videoId: 'v', related: false, reason: 'Off topic', at: 1 }, 1)
  assert.equal(cacheFind(c, 'b', 'v', 1), null, 'another task asks again')
  c = cacheAdd(c, { taskId: 'a', videoId: 'v', related: true, reason: 'Off topic', at: 2, why: 'the lab uses this' }, 2)
  assert.equal(c.length, 1)
  assert.deepEqual([cacheFind(c, 'a', 'v', 2).related, cacheFind(c, 'a', 'v', 2).why], [true, 'the lab uses this'])
})
