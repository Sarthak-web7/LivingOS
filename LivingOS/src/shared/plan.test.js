// The day plan: time blocks, snapping, and how blocks sit side by side. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockLength, blockOf, columnAt, elapsed, layoutBlocks, minLabel, snap } from './plan.js'

const DAY = '2026-12-20'
let n = 0
const task = (fields) => ({ id: `b${++n}`, title: `b${n}`, day: DAY, done: false, order: n, estimate: null, start: null, ...fields })

test('times snap to the nearest quarter hour', () => {
  assert.equal(snap(67), 60)
  assert.equal(snap(68), 75)
  assert.equal(snap(-10), 0)
  assert.equal(snap(1500), 1440)
})

test('a block lasts its estimate, or an hour, and stops at midnight', () => {
  assert.deepEqual(blockOf(task({ start: '09:30', estimate: 45 })), { start: 570, end: 615 })
  assert.deepEqual(blockOf(task({ start: '14:00' })), { start: 840, end: 900 })
  assert.deepEqual(blockOf(task({ start: '23:30', estimate: 60 })), { start: 1410, end: 1440 })
  assert.equal(blockOf(task({})), null)
})

test('overlapping blocks share the width; a block on its own gets all of it', () => {
  const a = task({ start: '09:00', estimate: 60 })
  const b = task({ start: '09:30', estimate: 60 })
  const c = task({ start: '12:00', estimate: 30 })
  const other = task({ start: '09:00', day: '2026-12-21' })
  const laid = layoutBlocks([a, b, c, other], DAY)
  const of = (t) => laid.find((x) => x.task.id === t.id)
  assert.equal(laid.length, 3)
  assert.deepEqual([of(a).col, of(a).cols], [0, 2])
  assert.deepEqual([of(b).col, of(b).cols], [1, 2])
  assert.deepEqual([of(c).col, of(c).cols], [0, 1])
})

test('a block that ends as the next starts does not share its width', () => {
  const a = task({ start: '09:00', estimate: 60 })
  const b = task({ start: '10:00', estimate: 60 })
  const laid = layoutBlocks([a, b], DAY)
  assert.deepEqual(laid.map((x) => x.cols), [1, 1])
})

test('minute labels read like a clock', () => {
  assert.equal(minLabel(0), '00:00')
  assert.equal(minLabel(615), '10:15')
  assert.equal(minLabel(1440), '24:00')
})

test('a point across the week falls in one of its day columns', () => {
  assert.equal(columnAt(0, 700, 7), 0)
  assert.equal(columnAt(99, 700, 7), 0)
  assert.equal(columnAt(100, 700, 7), 1)
  assert.equal(columnAt(699, 700, 7), 6)
  assert.equal(columnAt(-40, 700, 7), 0)
  assert.equal(columnAt(900, 700, 7), 6)
  assert.equal(columnAt(300, 700, 1), 0)
})

test('blockLength: the length, or what is left while it runs', () => {
  assert.equal(blockLength(540, 600), '1h')
  assert.equal(blockLength(660, 750), '1h 30m')
  assert.equal(blockLength(540, 570), '30m')
  assert.equal(blockLength(570, 630, 605), '25m left')
  assert.equal(blockLength(570, 630, 629.5), '1m left')
  assert.equal(blockLength(570, 630, 650), '1h') // liveAt past the end: just the length
  assert.equal(blockLength(570, 630, 560), '1h') // before it starts
})

test('elapsed: share of a block already gone, clamped', () => {
  assert.equal(elapsed(570, 630, 600), 0.5)
  assert.equal(elapsed(570, 630, 500), 0)
  assert.equal(elapsed(570, 630, 700), 1)
})
