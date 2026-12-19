// How the 640 × 360 pixel-art frame is sized to the window. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitCanvas } from './renderer.js'

test('whole-number pixel scaling when it is close to filling the window', () => {
  assert.deepEqual(fitCanvas(1920, 1080, 1), { width: 1920, height: 1080, whole: true })
  // 1440 × 900: ×2 gives 1280 × 720, 89% of the exact fit, so it stays crisp.
  assert.deepEqual(fitCanvas(1440, 900, 1), { width: 1280, height: 720, whole: true })
  // On a 2× screen the multiple is counted in device pixels: ×4 → 1280 × 720 CSS pixels.
  assert.deepEqual(fitCanvas(1440, 900, 2), { width: 1280, height: 720, whole: true })
})

test('fits exactly when whole-number scaling would leave too much empty', () => {
  // 1250 × 703: ×1 gives 640 × 360, only 51% of the exact fit.
  const r = fitCanvas(1250, 703, 1)
  assert.equal(r.whole, false)
  assert.ok(Math.abs(r.width / r.height - 16 / 9) < 0.01, 'never stretches unevenly')
  assert.ok(r.width <= 1250 && r.height <= 703)
  assert.ok(r.width > 1240 || r.height > 700, 'fills the limiting side')
})

test('a window smaller than one art frame still gets the whole frame', () => {
  const r = fitCanvas(500, 400, 1)
  assert.equal(r.whole, false)
  assert.ok(r.width <= 500 && r.height <= 400 && r.width > 490)
})
