import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trackInk } from './pixel.js'
import { flushFx } from './compose.js'

// A stand-in for a canvas layer that records what the pixel pass asks of it.
function fakeLayer(w = 4, h = 3) {
  const calls = []
  const g = {
    calls,
    setTransform() {},
    clearRect() {
      calls.push('clearRect')
    },
    getImageData(x, y, cw, ch) {
      calls.push('getImageData')
      return { data: new Uint8ClampedArray(cw * ch * 4) }
    },
    putImageData() {},
    fillRect() {},
    fill() {},
    stroke() {},
    drawImage() {},
  }
  return { c: { name: 'layer canvas' }, g, w, h }
}
const reads = (L) => L.g.calls.filter((c) => c === 'getImageData').length

test('flushFx skips an effect layer nothing was drawn on', () => {
  const soft = trackInk(fakeLayer())
  const hard = trackInk(fakeLayer())
  const composited = []
  const it = { soft, hard, F: { drawImage: (c) => composited.push(c) } }

  soft.g.fillRect(0, 0, 1, 1)
  flushFx(it)
  assert.equal(reads(soft), 1)
  assert.equal(reads(hard), 0)
  assert.deepEqual(composited, [soft.c])

  // A flush leaves the layer clean, so the next flush with nothing new reads nothing.
  flushFx(it)
  assert.equal(reads(soft), 1)
  hard.g.drawImage({}, 0, 0)
  flushFx(it)
  assert.equal(reads(hard), 1)
})

test('flushFx still flushes a layer that is not tracked', () => {
  const soft = fakeLayer()
  const hard = fakeLayer()
  flushFx({ soft, hard, F: { drawImage() {} } })
  assert.equal(reads(soft), 1)
  assert.equal(reads(hard), 1)
})
