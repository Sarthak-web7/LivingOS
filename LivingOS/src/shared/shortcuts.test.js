// The dashboard's keys. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keysOf, PAGE_NAMES, shortcutOf, shortcutsFor } from './shortcuts.js'

const PAGES = Object.keys(PAGE_NAMES)
// 'Ctrl+Shift+z' as a key event; `more` for what the keyboard makes of it.
const press = (keys, more = {}) => {
  const mods = keys.split('+')
  const key = mods.pop()
  return { key, code: `Key${key.toUpperCase()}`, ctrlKey: mods.includes('Ctrl'), altKey: mods.includes('Alt'), shiftKey: mods.includes('Shift'), metaKey: mods.includes('Meta'), ...more }
}
const id = (e, page) => shortcutOf(e, page)?.id

test('no key means two things on a page', () => {
  for (const page of PAGES) {
    const { page: own, everywhere } = shortcutsFor(page)
    const all = [...own, ...everywhere].filter((s) => s.id).flatMap((s) => [s.keys, ...(s.also ?? [])])
    assert.deepEqual(all.filter((k, i) => all.indexOf(k) !== i), [], page)
  }
})

test("none is a key Chrome keeps, or one of its Alt keys on Windows", () => {
  const taken = ['Alt+D', 'Alt+E', 'Alt+F', 'Ctrl+N', 'Ctrl+T', 'Ctrl+W']
  for (const page of PAGES) {
    const { page: own, everywhere } = shortcutsFor(page)
    assert.deepEqual([...own, ...everywhere].filter((s) => taken.includes(s.keys)), [])
  }
})

test('Alt and a letter works on every page', () => {
  for (const page of PAGES) {
    assert.equal(id(press('Alt+p'), page), 'plan')
    assert.equal(id(press('Alt+n'), page), 'new-task')
    assert.equal(id(press('Ctrl+z'), page), 'undo')
    assert.equal(id(press('Ctrl+Shift+Z'), page), 'redo')
  }
})

test('letters are for the search on the new tab, and keys on the other two', () => {
  for (const key of ['t', 'n', 'd', '?', '/']) assert.equal(shortcutOf(press(key), 'home'), null, key)
  assert.equal(id(press('t'), 'plan'), 'today')
  assert.equal(id(press('m'), 'time'), 'month')
  assert.equal(shortcutOf(press('m'), 'plan'), null)
  assert.equal(id(press('Shift+?'), 'time'), 'shortcuts')
})

test('the modifiers have to match', () => {
  assert.equal(shortcutOf(press('Alt+Shift+t'), 'plan'), null)
  assert.equal(shortcutOf(press('Ctrl+Alt+p'), 'plan'), null) // AltGr
  assert.equal(shortcutOf(press('Ctrl+Shift+C'), 'plan'), null) // DevTools
  assert.equal(id(press('Meta+c'), 'plan'), 'copy')
  assert.equal(id(press('Delete'), 'home'), 'delete')
  assert.equal(id(press('Backspace'), 'plan'), 'delete')
  assert.equal(shortcutOf(press('Backspace'), 'home'), null)
  assert.equal(id(press('ArrowLeft'), 'time'), 'prev')
})

test('Caps Lock and other alphabets change nothing; a letter somewhere else on the keyboard does', () => {
  assert.equal(id(press('T'), 'plan'), 'today')
  assert.equal(id(press('Alt+म', { code: 'KeyC' }), 'home'), 'customize')
  assert.equal(id(press('Alt+k', { code: 'KeyT' }), 'home'), undefined) // Dvorak
  assert.equal(id(press('Ctrl+Shift+/', { code: 'Digit7' }), 'home'), 'shortcuts') // German
})

test('a menu shows the key that works everywhere, and none where the page has none', () => {
  assert.equal(keysOf('new-task', 'plan'), 'Alt+N')
  assert.equal(keysOf('delete', 'home'), 'Del')
  assert.equal(keysOf('delete', 'time'), undefined)
})
