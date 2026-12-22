// "Worth it?": the answers kept, and the line the card makes of them. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addWorth, worthLine } from './worth.js'

const add = (list, domain, answer, at = list.length) => addWorth(list, { at, domain, answer })

test('the newest 50 answers are kept, newest last', () => {
  let list = []
  for (let i = 0; i < 53; i++) list = add(list, 'youtube.com', 'yes', i)
  assert.equal(list.length, 50)
  assert.equal(list[0].at, 3)
  assert.equal(list.at(-1).at, 52)
})

test('the verdict line needs three answers for this site and at least one no', () => {
  let list = add(add([], 'youtube.com', 'no'), 'youtube.com', 'no')
  assert.equal(worthLine(list, 'youtube.com'), null)
  list = add(list, 'instagram.com', 'no')
  assert.equal(worthLine(list, 'youtube.com'), null, 'another site does not count')
  list = add(add(list, 'youtube.com', 'yes'), 'youtube.com', 'no')
  assert.equal(worthLine(list, 'youtube.com'), 'Last 4 breaks here: 3 not worth it')
  assert.equal(worthLine([0, 1, 2].reduce((l) => add(l, 'x.com', 'meh'), []), 'x.com'), null)
})

test('only the last five answers count', () => {
  let list = []
  for (let i = 0; i < 4; i++) list = add(list, 'youtube.com', 'no')
  for (let i = 0; i < 5; i++) list = add(list, 'youtube.com', i < 2 ? 'no' : 'yes')
  assert.equal(worthLine(list, 'youtube.com'), 'Last 5 breaks here: 2 not worth it')
})
