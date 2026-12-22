// The simple look: the 960 x 540 world fitted into the window, and the bosses' plain shapes. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitWorld, shapeSize } from './flat.js'

test('the world is letterboxed into the window, never stretched', () => {
  assert.deepEqual(fitWorld(1920, 1080), { scale: 2, x: 0, y: 0 })
  assert.deepEqual(fitWorld(1000, 1000), { scale: 1000 / 960, x: 0, y: (1000 - (540 * 1000) / 960) / 2 })
  assert.deepEqual(fitWorld(2000, 540), { scale: 1, x: 520, y: 0 })
})

test('each boss is one plain shape, squashed at most 30% in a deep crouch', () => {
  assert.deepEqual(shapeSize('square', 0), { w: 92, h: 92 })
  assert.deepEqual(shapeSize('column', 0), { w: 56, h: 150 })
  assert.deepEqual(shapeSize('diamond', 0), { w: 104, h: 104 })
  const deep = shapeSize('column', 1)
  assert.ok(Math.abs(deep.h - 105) < 1e-9, `height ${deep.h}`)
  assert.ok(deep.w > 56, 'it widens as it squashes')
  assert.deepEqual(shapeSize('column', 5), deep, 'a crouch past 1 squashes no further')
})
