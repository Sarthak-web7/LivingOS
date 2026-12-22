// YouTube on a task pass: counting videos opened, minutes played, watch ids. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addPlay, freshPass, openVideo, samePass, useOverride, watchId } from './videoRules.js'

test('the fifth different video asks, a repeat does not count', () => {
  let vp = freshPass(1), ask
  for (const id of ['a', 'b', 'c', 'd']) ({ vp, ask } = openVideo(vp, id, id))
  assert.equal(ask, null)
  ;({ vp, ask } = openVideo(vp, 'b', 'b')); assert.equal(ask, null); assert.equal(vp.ids.length, 4)
  ;({ vp, ask } = openVideo(vp, 'e', 'e')); assert.equal(ask, 'hop')
  for (const id of ['f', 'g', 'h', 'i']) ({ vp, ask } = openVideo(vp, id, id))
  assert.equal(ask, null)
  ;({ vp, ask } = openVideo(vp, 'j', 'j')); assert.equal(ask, 'hop')
})

test('a reload keeps the count for the same pass, a new pass starts over', () => {
  const vp = openVideo(freshPass(7), 'a', 'a').vp
  const stored = structuredClone(vp)
  assert.equal(samePass(stored, 7), true)
  assert.equal(samePass(stored, 8), false)
  assert.equal(samePass(null, 7), false)
})

test('every 20 minutes of playing asks once', () => {
  let { vp, ask } = addPlay(freshPass(1), 1_199_000); assert.equal(ask, null)
  ;({ vp, ask } = addPlay(vp, 2_000)); assert.equal(ask, 'still')
  ;({ vp, ask } = addPlay(vp, 600_000)); assert.equal(ask, null)
  ;({ vp, ask } = addPlay(vp, 600_000)); assert.equal(ask, 'still')
})

test('the override is used once', () => {
  const vp = useOverride(freshPass(1))
  assert.equal(vp.overrideUsed, true)
  assert.equal(freshPass(1).overrideUsed, false)
})

test('watch ids', () => {
  assert.equal(watchId('https://www.youtube.com/watch?v=abc123&t=4'), 'abc123')
  assert.equal(watchId('https://m.youtube.com/watch?v=abc123'), 'abc123')
  assert.equal(watchId('https://www.youtube.com/results?search_query=x'), null)
  assert.equal(watchId('https://www.youtube.com/watch'), null)
  assert.equal(watchId('not a url'), null)
})
