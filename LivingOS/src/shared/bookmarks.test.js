// The bookmarks bar: the tree model, URL rules, where clicks open, overflow, drops and menus. Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withNtpDefaults } from './ntp.js'
import {
  addPlace,
  barModel,
  canDrop,
  canHold,
  directBookmarks,
  dropPlace,
  dropTitle,
  dropZone,
  findNode,
  fitCount,
  gapTarget,
  isBookmarklet,
  isInside,
  menuFor,
  normalizeUrl,
  openWhere,
  snapshot,
} from './bookmarks.js'

const uni = { id: '11', parentId: '1', index: 1, title: 'Uni', children: [
  { id: '20', parentId: '11', index: 0, title: 'Week 6', url: 'https://a.com/' },
  { id: '21', parentId: '11', index: 1, title: 'Assignments', children: [{ id: '30', parentId: '21', index: 0, title: 'Pset', url: 'https://b.com/' }] },
  { id: '22', parentId: '11', index: 2, title: 'Run', url: 'javascript:alert(1)' },
] }
const cs50 = { id: '10', parentId: '1', index: 0, title: 'CS50', url: 'https://cs50.harvard.edu/' }
const tree = [{ id: '0', children: [
  { id: '1', title: 'Bookmarks bar', children: [cs50, uni] },
  { id: '2', title: 'Other bookmarks', children: [] },
  { id: '3', title: 'Mobile bookmarks', children: [{ id: '40', parentId: '3', index: 0, title: 'Phone', url: 'https://c.com/' }] },
] }]
const ids = (items) => items.filter((i) => !i.sep).map((i) => i.id)

test('the bar model: bar items, Other and Mobile only when they hold something', () => {
  const m = barModel(tree)
  assert.deepEqual(m.bar.map((n) => n.id), ['10', '11'])
  assert.equal(m.other, null)
  assert.equal(m.mobile.id, '3')
  assert.deepEqual(barModel([]), { bar: [], other: null, mobile: null })
  assert.deepEqual(barModel(undefined), { bar: [], other: null, mobile: null })
})

test('finding nodes and ancestry', () => {
  assert.equal(findNode(tree, '30').title, 'Pset')
  assert.equal(findNode(tree, '99'), null)
  assert.equal(isInside(tree, '30', '11'), true)
  assert.equal(isInside(tree, '11', '11'), true)
  assert.equal(isInside(tree, '10', '11'), false)
})

test('URLs: https added, junk refused', () => {
  assert.equal(normalizeUrl('cs50.harvard.edu'), 'https://cs50.harvard.edu/')
  assert.equal(normalizeUrl(' http://x.com '), 'http://x.com/')
  assert.equal(normalizeUrl('localhost:3000'), 'https://localhost:3000/')
  assert.equal(normalizeUrl('chrome://bookmarks'), 'chrome://bookmarks')
  assert.equal(normalizeUrl('javascript:void(0)'), 'javascript:void(0)')
  assert.equal(normalizeUrl('not a url'), null)
  assert.equal(normalizeUrl('notes'), null)
  assert.equal(normalizeUrl(''), null)
})

test('bookmarklets', () => {
  assert.equal(isBookmarklet('javascript:alert(1)'), true)
  assert.equal(isBookmarklet('JavaScript:x'), true)
  assert.equal(isBookmarklet('https://a.com'), false)
  assert.equal(isBookmarklet(undefined), false)
})

test('where a click opens', () => {
  assert.equal(openWhere({ button: 0 }), 'here')
  assert.equal(openWhere({ button: 1 }), 'tab')
  assert.equal(openWhere({ button: 0, ctrlKey: true }), 'tab')
  assert.equal(openWhere({ button: 0, metaKey: true }), 'tab')
  assert.equal(openWhere({ button: 0, shiftKey: true }), 'window')
  assert.equal(openWhere({ button: 0, ctrlKey: true, shiftKey: true }), 'tab')
})

test('overflow fitting', () => {
  assert.equal(fitCount([100, 100, 100], 400, 4, 28), 3)
  assert.equal(fitCount([100, 100, 100], 250, 4, 28), 2)
  assert.equal(fitCount([300], 200, 4, 28), 0)
  assert.equal(fitCount([], 100, 4, 28), 0)
})

test('drop zones: halves for bookmarks, quarters for folders', () => {
  assert.equal(dropZone(10, 0, 100, false), 'before')
  assert.equal(dropZone(60, 0, 100, false), 'after')
  assert.equal(dropZone(10, 0, 100, true), 'before')
  assert.equal(dropZone(25, 0, 100, true), 'into')
  assert.equal(dropZone(75, 0, 100, true), 'into')
  assert.equal(dropZone(90, 0, 100, true), 'after')
})

test('drop places and refusals', () => {
  assert.deepEqual(dropPlace(uni, 'into'), { parentId: '11' })
  assert.deepEqual(dropPlace(cs50, 'before'), { parentId: '1', index: 0 })
  assert.deepEqual(dropPlace(cs50, 'after'), { parentId: '1', index: 1 })
  assert.equal(canDrop(tree, '11', { parentId: '21' }), false)
  assert.equal(canDrop(tree, '11', { parentId: '11' }), false)
  assert.equal(canDrop(tree, '10', { parentId: '11' }), true)
  assert.equal(canDrop(tree, '2', { parentId: '1' }), false)
  assert.equal(canDrop(tree, '10', { parentId: '99' }), false)
})

test('a drop in the gap between two items goes next to them, not to the end', () => {
  const spans = [{ start: 8, end: 60 }, { start: 68, end: 120 }, { start: 128, end: 200 }]
  assert.deepEqual(gapTarget(64, spans), { index: 1, zone: 'before' })
  assert.deepEqual(gapTarget(124, spans), { index: 2, zone: 'before' })
  assert.deepEqual(gapTarget(3, spans), { index: 0, zone: 'before' })
  assert.equal(gapTarget(260, spans), null) // past the last item: the end of the folder
  assert.equal(gapTarget(30, []), null)
})

test('where "Add…" from a menu puts the new item', () => {
  assert.deepEqual(addPlace(cs50, '1'), { parentId: '1', index: 1 })
  assert.deepEqual(addPlace(uni, '1'), { parentId: '1', index: 2 })
  // Other and Mobile live in the root, which takes nothing: the new item goes inside them.
  assert.deepEqual(addPlace({ id: '2', parentId: '0', index: 1, title: 'Other bookmarks', children: [] }, '1'), { parentId: '2' })
  assert.deepEqual(addPlace({ id: '3', parentId: '0', index: 2, title: 'Mobile bookmarks', children: [] }, '1'), { parentId: '3' })
  assert.deepEqual(addPlace(null, '11'), { parentId: '11' })
})

test('folders that can take a drop or a new bookmark', () => {
  assert.equal(canHold(tree, '11'), true)
  assert.equal(canHold(tree, '1'), true)
  assert.equal(canHold(tree, '0'), false)
  assert.equal(canHold(tree, '10'), false)
  assert.equal(canHold(tree, '99'), false)
  assert.equal(canHold([{ id: '0', children: [{ id: '5', title: 'Managed', unmodifiable: 'managed', children: [] }] }], '5'), false)
})

test('menus', () => {
  assert.deepEqual(ids(menuFor(cs50)), ['open-tab', 'open-window', 'edit', 'copy', 'delete', 'add', 'add-folder'])
  assert.deepEqual(menuFor(uni)[0], { id: 'open-all', label: 'Open all (1)' })
  assert.deepEqual(ids(menuFor(uni)), ['open-all', 'open-all-window', 'rename', 'delete', 'add', 'add-folder'])
  const other = menuFor(tree[0].children[1])
  assert.deepEqual(ids(other), ['open-all', 'open-all-window', 'add', 'add-folder'])
  assert.equal(other.find((i) => i.id === 'open-all').disabled, true)
  assert.deepEqual(ids(menuFor(null)), ['add', 'add-folder', 'manager'])
  const run = menuFor(uni.children[2])
  assert.equal(run.find((i) => i.id === 'open-tab').disabled, true)
  assert.equal(run.find((i) => i.id === 'open-window').disabled, true)
  const labels = [...menuFor(cs50), ...menuFor(uni), ...menuFor(null)].filter((i) => !i.sep).map((i) => i.label)
  for (const label of ['Open in new tab', 'Open in new window', 'Edit…', 'Copy link', 'Delete', 'Add bookmark…', 'Add folder…', 'Open all in new window', 'Rename…', 'Bookmark manager']) {
    assert.ok(labels.includes(label), label)
  }
})

test('snapshot keeps the whole subtree for undo', () => {
  assert.deepEqual(snapshot(uni), {
    title: 'Uni',
    children: [
      { title: 'Week 6', url: 'https://a.com/' },
      { title: 'Assignments', children: [{ title: 'Pset', url: 'https://b.com/' }] },
      { title: 'Run', url: 'javascript:alert(1)' },
    ],
  })
})

test('own bookmarks only, for open all', () => {
  assert.deepEqual(directBookmarks(uni).map((n) => n.id), ['20'])
})

test('dropped link titles', () => {
  assert.equal(dropTitle('', 'https://www.example.com/a'), 'example.com')
  assert.equal(dropTitle(' Hello ', 'https://x.com'), 'Hello')
})

test('the pref defaults on', () => {
  assert.equal(withNtpDefaults({}).bookmarks, true)
  assert.equal(withNtpDefaults({ bookmarks: false }).bookmarks, false)
})
