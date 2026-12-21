// The bookmarks bar, decided without Chrome: which nodes show, where a click opens, what fits,
// where a drop lands and what the right-click menu offers. Nodes are chrome.bookmarks tree nodes.
import { hostOf } from './sites.js'

// Chrome's fixed folder ids.
export const BAR_ID = '1'
export const OTHER_ID = '2'
export const MOBILE_ID = '3'

export const MIN_DROP_WIDTH = 180 // a dropdown is its folder's width, but never narrower than this
export const OPEN_ALL_ASK = 15 // "Open all" asks first past this many tabs
export const HOVER_OPEN_MS = 500 // holding a drag over a folder opens it
export const UNDO_MS = 6000 // how long "Deleted · Undo" stays

const PERMANENT = new Set(['0', BAR_ID, OTHER_ID, MOBILE_ID])

export function isFolder(node) {
  return Boolean(node) && !node.url
}

// Chrome's own folders, and anything an admin manages, can't be renamed, deleted or dragged.
// Newer Chrome marks its own folders with folderType, which also covers account copies of them.
export function isPermanent(node) {
  return Boolean(node) && (PERMANENT.has(node.id) || Boolean(node.unmodifiable) || Boolean(node.folderType))
}

const childById = (root, id) => root?.children?.find((n) => n.id === id) ?? null
const filled = (node) => (node?.children?.length ? node : null)

export function barModel(tree) {
  const root = tree?.[0]
  return {
    bar: childById(root, BAR_ID)?.children ?? [],
    other: filled(childById(root, OTHER_ID)),
    mobile: filled(childById(root, MOBILE_ID)),
  }
}

export function findNode(tree, id) {
  const stack = [...(tree || [])]
  while (stack.length) {
    const node = stack.pop()
    if (node.id === id) return node
    if (node.children) stack.push(...node.children)
  }
  return null
}

// True when `id` is `ancestorId` itself or sits anywhere under it.
export function isInside(tree, id, ancestorId) {
  const ancestor = findNode(tree, ancestorId)
  return Boolean(ancestor) && findNode([ancestor], id) !== null
}

export function isBookmarklet(url) {
  return /^javascript:/i.test(url || '')
}

// What someone typed as a bookmark's URL, made openable, or null when it isn't a URL.
export function normalizeUrl(text) {
  const t = String(text ?? '').trim()
  if (!t) return null
  try {
    if (/^[a-z][\w+.-]*:\d+(\/|$)/i.test(t)) return new URL(`https://${t}`).href // localhost:3000
    if (/^[a-z][\w+.-]*:/i.test(t)) return new URL(t).href
    if (!/\s/.test(t) && t.includes('.')) return new URL(`https://${t}`).href
  } catch {
    return null
  }
  return null
}

// Chrome's rules: middle, Ctrl or Cmd opens a background tab; Shift opens a window.
export function openWhere({ button, ctrlKey, metaKey, shiftKey }) {
  if (button === 1 || ctrlKey || metaKey) return 'tab'
  if (shiftKey) return 'window'
  return 'here'
}

// How many of the items fit in `room`, leaving space for the » button when not all of them do.
export function fitCount(widths, room, gap, moreWidth) {
  const n = widths.length
  const total = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, n - 1)
  if (total <= room) return n
  let used = 0
  let k = 0
  while (k < n && used + widths[k] + gap * (k + 1) + moreWidth <= room) {
    used += widths[k]
    k += 1
  }
  return k
}

// Bookmarks split in halves (before/after); folders in quarters, with the middle half meaning "into".
export function dropZone(pos, start, size, folder) {
  if (folder) {
    if (pos < start + size / 4) return 'before'
    if (pos > start + (3 * size) / 4) return 'after'
    return 'into'
  }
  return pos < start + size / 2 ? 'before' : 'after'
}

// The index is in Chrome's before-removal numbering, so it goes straight to chrome.bookmarks.move.
export function dropPlace(node, zone) {
  if (zone === 'into') return { parentId: node.id }
  return { parentId: node.parentId, index: node.index + (zone === 'after' ? 1 : 0) }
}

// The pointer in the gap before an item (spans in order, start/end along the row's axis) belongs to that
// item's leading edge, so a drop there lands between the two. Past the last item it's the folder's end: null.
export function gapTarget(pos, spans) {
  const index = spans.findIndex((s) => pos < s.start)
  return index === -1 ? null : { index, zone: 'before' }
}

// Where "Add…" from a menu puts the new item: right after what it was opened on, or at the end of the
// row's folder from empty space. Other and Mobile sit in the root, which takes nothing, so it goes inside them.
export function addPlace(node, parentId) {
  if (!node) return { parentId }
  if (isFolder(node) && isPermanent(node)) return { parentId: node.id }
  return { parentId: node.parentId, index: node.index + 1 }
}

// A folder something can be dropped or added into: not a bookmark, the root, or a managed folder.
export function canHold(tree, parentId) {
  const parent = findNode(tree, parentId)
  return Boolean(parent) && isFolder(parent) && parent.id !== '0' && !parent.unmodifiable
}

export function canDrop(tree, dragId, place) {
  const node = findNode(tree, dragId)
  if (!node || isPermanent(node) || !canHold(tree, place?.parentId)) return false
  return !isInside(tree, place.parentId, dragId)
}

// A folder's own bookmarks, without subfolders or bookmarklets: what "Open all" opens.
export function directBookmarks(folder) {
  return (folder?.children ?? []).filter((n) => n.url && !isBookmarklet(n.url))
}

const item = (id, label, disabled) => (disabled ? { id, label, disabled: true } : { id, label })
const SEP = { sep: true }

// Groups separated by {sep:true}, with empty groups dropped.
function grouped(...groups) {
  const out = []
  for (const g of groups.filter((g) => g.length)) {
    if (out.length) out.push(SEP)
    out.push(...g)
  }
  return out
}

// The right-click menu for a bookmark, a folder, or empty space (null).
export function menuFor(node) {
  const add = [item('add', 'Add bookmark…'), item('add-folder', 'Add folder…')]
  if (!node) return grouped(add, [item('manager', 'Bookmark manager')])
  const managed = Boolean(node.unmodifiable)
  const adds = managed ? [] : add
  if (isFolder(node)) {
    const n = directBookmarks(node).length
    const open = [item('open-all', `Open all (${n})`, n === 0), item('open-all-window', 'Open all in new window', n === 0)]
    const edit = isPermanent(node) ? [] : [item('rename', 'Rename…'), item('delete', 'Delete')]
    return grouped(open, edit, adds)
  }
  const script = isBookmarklet(node.url)
  const open = [item('open-tab', 'Open in new tab', script), item('open-window', 'Open in new window', script)]
  const edit = managed ? [item('copy', 'Copy link')] : [item('edit', 'Edit…'), item('copy', 'Copy link'), item('delete', 'Delete')]
  return grouped(open, edit, adds)
}

// Enough of a subtree to rebuild it after a delete.
export function snapshot(node) {
  if (isFolder(node)) return { title: node.title, children: (node.children ?? []).map(snapshot) }
  return { title: node.title, url: node.url }
}

// A dropped link's title: the dragged text, or else the site's host.
export function dropTitle(text, url) {
  return String(text ?? '').trim() || hostOf(url) || url
}
