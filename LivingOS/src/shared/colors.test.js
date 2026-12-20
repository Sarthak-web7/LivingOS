// Task colours: the palette, and a tag remembering the colour you gave it. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colorHex, knownColor, tagColor, TASK_COLORS } from './colors.js'

test('every colour has a key, a name and a hex', () => {
  assert.equal(TASK_COLORS.length, 8)
  for (const c of TASK_COLORS) assert.match(c.hex, /^#[0-9a-f]{6}$/)
  assert.equal(new Set(TASK_COLORS.map((c) => c.key)).size, 8)
})

test('a colour key turns into its hex; anything else is no colour', () => {
  assert.equal(colorHex('teal'), TASK_COLORS.find((c) => c.key === 'teal').hex)
  assert.equal(colorHex('nope'), null)
  assert.equal(colorHex(null), null)
  assert.equal(colorHex(undefined), null)
})

test('a tag takes the colour of its newest coloured task', () => {
  const tasks = [
    { id: 'a', tag: 'physics', color: 'blue', createdAt: 1 },
    { id: 'b', tag: 'physics', color: 'green', createdAt: 3 },
    { id: 'c', tag: 'physics', color: null, createdAt: 5 },
    { id: 'd', tag: 'cs50', color: 'red', createdAt: 9 },
  ]
  assert.equal(tagColor(tasks, 'physics'), 'green')
  assert.equal(tagColor(tasks, 'cs50'), 'red')
  assert.equal(tagColor(tasks, 'maths'), null)
  assert.equal(tagColor(tasks, null), null)
})

test('a colour key that is no longer in the palette is ignored for tags', () => {
  assert.equal(tagColor([{ id: 'a', tag: 'x', color: 'mauve', createdAt: 1 }], 'x'), null)
})

test('a colour key not in the palette counts as no colour', () => {
  assert.equal(knownColor('teal'), 'teal')
  assert.equal(knownColor('mauve'), null)
  assert.equal(knownColor(undefined), null)
})
