// The line above the search: which lines fit the hour, and how one gets picked. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fillGreeting, greetingPool, keepsGreeting, needsName, partOfDay, pickGreeting, readLast, writeLast } from './greeting.js'

const FRI = '2026-12-25'
const at = (day, hm) => new Date(`${day}T${hm}:00`).getTime()
const cycle = (values) => {
  let i = 0
  return () => values[i++ % values.length]
}

test('parts of the day follow the hour', () => {
  const cases = [
    ['00:00', 'night'],
    ['04:59', 'night'],
    ['05:00', 'early'],
    ['07:59', 'early'],
    ['08:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['16:59', 'afternoon'],
    ['17:00', 'evening'],
    ['21:59', 'evening'],
    ['22:00', 'night'],
  ]
  for (const [hm, part] of cases) assert.equal(partOfDay(at(FRI, hm)), part, hm)
})

test('the weekday line names today', () => {
  assert.ok(greetingPool(at(FRI, '09:00'), true).includes('Happy Friday, {name}'))
  for (const hm of ['19:00', '23:00']) {
    assert.ok(!greetingPool(at(FRI, hm), true).some((t) => t.startsWith('Happy ')), hm)
  }
})

test('night has no any-time lines', () => {
  assert.ok(!greetingPool(at(FRI, '23:00'), true).includes('Welcome back, {name}'))
  assert.ok(greetingPool(at(FRI, '14:00'), true).includes('Welcome back, {name}'))
})

test('without a name, lines that are only the name leave the pool', () => {
  assert.ok(greetingPool(at(FRI, '14:00'), true).includes('{name} returns!'))
  assert.ok(!greetingPool(at(FRI, '14:00'), false).includes('{name} returns!'))
  assert.equal(needsName('{name} returns!'), true)
  assert.equal(needsName('Up late, {name}?'), false)
  assert.equal(needsName('Hello, night owl'), false)
})

test('filling a name', () => {
  assert.equal(fillGreeting('Up late, {name}?', 'Sarthak'), 'Up late, Sarthak?')
  assert.equal(fillGreeting('Up late, {name}?', ''), 'Up late?')
  assert.equal(fillGreeting('Morning, {name}', '  '), 'Morning')
  assert.equal(fillGreeting('Morning, {name}', '  Sarthak '), 'Morning, Sarthak')
  assert.equal(fillGreeting('Hello, night owl', 'Sarthak'), 'Hello, night owl')
})

test('the pick never repeats the last line', () => {
  const now = at(FRI, '14:00')
  const pool = greetingPool(now, true)
  const last = 'Good afternoon, {name}'
  const rand = cycle([0, 0.2, 0.4, 0.6, 0.8, 0.99])
  for (let i = 0; i < 12; i++) {
    const line = pickGreeting({ now, name: 'Sarthak', last, rand })
    assert.ok(pool.includes(line), line)
    assert.notEqual(line, last)
  }
})

test('a space-only name picks as no name', () => {
  const now = at(FRI, '14:00')
  for (let r = 0; r < 1; r += 0.05) {
    assert.notEqual(pickGreeting({ now, name: '   ', rand: () => r }), '{name} returns!')
  }
})

test('a last line from another part of day is ignored', () => {
  const now = at(FRI, '14:00')
  assert.equal(pickGreeting({ now, name: 'S', last: 'Up late, {name}?', rand: () => 0 }), greetingPool(now, true)[0])
})

test('a tab keeps its line while the part of day holds', () => {
  const held = { part: 'afternoon', line: 'Back at it, {name}' }
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), 'Sarthak'), true)
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), ''), true)
  assert.equal(keepsGreeting(held, at(FRI, '17:00'), 'Sarthak'), false)
})

test('clearing the name drops a line that needs it', () => {
  const held = { part: 'afternoon', line: '{name} returns!' }
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), 'Sarthak'), true)
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), ''), false)
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), '   '), false)
})

test('a weekday line held into the next day is dropped', () => {
  const held = { part: 'afternoon', line: 'Happy Friday, {name}' }
  assert.equal(keepsGreeting(held, at(FRI, '14:00'), 'Sarthak'), true)
  assert.equal(keepsGreeting(held, at('2026-12-26', '14:00'), 'Sarthak'), false)
})

test('the last line survives a storage that throws', () => {
  const broken = {
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('QuotaExceededError')
    },
  }
  assert.equal(readLast(broken), null)
  assert.doesNotThrow(() => writeLast(broken, 'Morning, {name}'))
  const map = new Map()
  const store = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, v) }
  writeLast(store, 'Morning, {name}')
  assert.equal(readLast(store), 'Morning, {name}')
})
