// The island's motion rules: its spring, the rolling minutes, when a change is a morph, and where a
// move glides from. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { glideFrom, islandForm, rollPlan, spring } from './motion.js'

// The values of a CSS linear() easing (evenly spaced, so no percentages).
const values = (easing) => easing.slice('linear('.length, -1).split(',').map((p) => Number(p.trim()))

test('a spring is a linear() easing from 0 to 1', () => {
  const { easing } = spring({ bounce: 0.3, duration: 500 })
  assert.match(easing, /^linear\(0, .*, 1\)$/)
  const v = values(easing)
  assert.equal(v[0], 0)
  assert.equal(v.at(-1), 1)
})

test('a bouncy spring overshoots, a flat one never does', () => {
  assert.ok(Math.max(...values(spring({ bounce: 0.3, duration: 500 }).easing)) > 1.03)
  const flat = values(spring({ bounce: 0, duration: 500 }).easing)
  assert.ok(Math.max(...flat) <= 1)
  for (let i = 1; i < flat.length; i++) assert.ok(flat[i] >= flat[i - 1])
})

test('a spring runs until it settles: longer than its duration, but not forever', () => {
  const { ms } = spring({ bounce: 0.3, duration: 500 })
  assert.ok(ms > 500 && ms < 1500, `ms ${ms}`)
})

test('a spring has a point about every frame, so it looks smooth', () => {
  const { easing, ms } = spring({ bounce: 0.2, duration: 400 })
  const n = values(easing).length
  assert.ok(n >= ms / 20 && n <= ms / 12, `${n} points over ${ms} ms`)
})

test('the minutes roll from the right: 9m to 10m rolls the 9 and brings in the 1, the m stays', () => {
  assert.deepEqual(rollPlan('9m', '10m'), [{ ch: '1', was: '' }, { ch: '0', was: '9' }, { ch: 'm', was: null }])
})

test('unchanged minutes, or none before, roll nothing', () => {
  assert.deepEqual(rollPlan('12m', '12m').map((c) => c.was), [null, null, null])
  assert.deepEqual(rollPlan(null, '5m').map((c) => c.was), [null, null])
})

test('an hour rolls every character that changed', () => {
  assert.deepEqual(rollPlan('59m', '1h'), [{ ch: '1', was: '9' }, { ch: 'h', was: 'm' }])
  assert.deepEqual(rollPlan('1h 09m', '1h 10m').map((c) => c.was), [null, null, null, '0', '9', null])
})

const capsule = { shape: 'capsule', view: { mode: 'counting', taskId: 'a', minutes: '12m', progress: 0.2 } }

test('new minutes or progress on the same shape are an update, not a morph', () => {
  const next = { ...capsule, view: { ...capsule.view, minutes: '13m', progress: 0.21 } }
  assert.equal(islandForm(capsule), islandForm(next))
})

test('a new shape, task, mode, question or heads-up is a morph', () => {
  const base = islandForm(capsule)
  assert.notEqual(base, islandForm({ ...capsule, shape: 'card' }))
  assert.notEqual(base, islandForm({ ...capsule, view: { ...capsule.view, taskId: 'b' } }))
  assert.notEqual(base, islandForm({ ...capsule, view: { ...capsule.view, mode: 'paused' } }))
  const ask = { shape: 'ask', view: capsule.view, ask: { id: 'q1', kind: 'away' } }
  assert.notEqual(islandForm(ask), islandForm({ ...ask, ask: { id: 'q2', kind: 'away' } }))
  const note = { shape: 'note', view: capsule.view, note: { id: 'n1' } }
  assert.notEqual(islandForm(note), islandForm({ ...note, note: { id: 'n2' } }))
  const review = { shape: 'ask', view: capsule.view, ask: { id: 'r', kind: 'review' } }
  assert.notEqual(islandForm(review), islandForm({ ...review, reviewing: true }))
})

test('a move glides from where the island was, measured at the corner it now sits in', () => {
  const was = { left: 100, top: 200, right: 190, bottom: 238 }
  // Dropped near the top-left: the top-left corners line up.
  assert.deepEqual(glideFrom(was, { left: 16, top: 16, right: 106, bottom: 54 }, 'tl'), { dx: 84, dy: 184 })
  // Pushed up by the pass pill in the bottom-right: only the bottom edge moved.
  assert.deepEqual(glideFrom({ left: 900, top: 700, right: 990, bottom: 738 }, { left: 900, top: 654, right: 990, bottom: 692 }, 'br'), { dx: 0, dy: 46 })
})

test('no glide without a place to come from', () => {
  assert.equal(glideFrom(null, { left: 0, top: 0, right: 10, bottom: 10 }, 'br'), null)
  assert.equal(glideFrom({ left: 0, top: 0, right: 0, bottom: 0 }, { left: 0, top: 0, right: 10, bottom: 10 }, 'br'), null)
})

test('no glide when the corner stayed put, even if the island changed size', () => {
  assert.equal(glideFrom({ left: 900, top: 700, right: 990, bottom: 738 }, { left: 704, top: 500, right: 990, bottom: 738 }, 'br'), null)
})
