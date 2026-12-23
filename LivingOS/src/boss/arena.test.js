// Fitting the world into a window. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitWorld } from './arena.js'
import { H, W } from './game.js'

test('the world is letterboxed into the window, never stretched', () => {
  assert.deepEqual(fitWorld(W * 2, H * 2), { scale: 2, x: 0, y: 0 })
  assert.deepEqual(fitWorld(W, H + 100), { scale: 1, x: 0, y: 50 })
  assert.deepEqual(fitWorld(W + 300, H), { scale: 1, x: 150, y: 0 })
  assert.equal(W / H, 16 / 9)
})
