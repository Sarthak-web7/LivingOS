// The user's Chrome bookmarks: read live, opened the way Chrome's bar opens them, and written back.
// Bookmarks never go through chrome.storage, so they stay out of useData.
import { useEffect, useState } from 'react'
import { BAR_ID, isFolder, snapshot } from '../shared/bookmarks.js'

const EVENTS = ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered', 'onImportEnded']

// The whole tree, re-read whenever anything changes (here, in Chrome, or through sync).
// Bursts (an import, a big drag) are coalesced into one read; nothing is read mid-import.
export function useBookmarkTree() {
  const [tree, setTree] = useState(null)
  useEffect(() => {
    const B = chrome.bookmarks
    let alive = true
    let importing = false
    let timer = 0
    const load = () => {
      timer = 0
      B.getTree().then((t) => alive && setTree(t))
    }
    const soon = () => {
      if (!importing && !timer) timer = setTimeout(load, 30)
    }
    const began = () => {
      importing = true
    }
    const ended = () => {
      importing = false
      soon()
    }
    const handlers = EVENTS.map((name) => [B[name], name === 'onImportEnded' ? ended : soon])
    B.onImportBegan.addListener(began)
    for (const [ev, fn] of handlers) ev.addListener(fn)
    load()
    return () => {
      alive = false
      clearTimeout(timer)
      B.onImportBegan.removeListener(began)
      for (const [ev, fn] of handlers) ev.removeListener(fn)
    }
  }, [])
  return tree
}

// 'here' replaces this tab (web pages directly, anything else through the tabs API, as the search
// box does); 'tab' is a background tab; 'window' is a new window.
export async function openUrl(url, where) {
  if (where === 'tab') return void (await chrome.tabs.create({ url, active: false }))
  if (where === 'window') return void (await chrome.windows.create({ url }))
  if (/^https?:/i.test(url)) return location.assign(url)
  const tab = await chrome.tabs.getCurrent()
  await chrome.tabs.update(tab.id, { url })
}

// "Open all": background tabs in order, or one new window holding them all.
export async function openAll(urls, where) {
  if (where === 'window') return void (await chrome.windows.create({ url: urls }))
  for (const url of urls) await chrome.tabs.create({ url, active: false })
}

export function addBookmark({ parentId, index, title, url }) {
  return chrome.bookmarks.create({ parentId, index, title, url })
}

export function addFolder({ parentId, index, title }) {
  return chrome.bookmarks.create({ parentId, index, title })
}

export function updateNode(id, changes) {
  return chrome.bookmarks.update(id, changes)
}

// `place` comes from dropPlace: its index is in Chrome's own before-removal numbering.
export function moveNode(id, { parentId, index }) {
  return chrome.bookmarks.move(id, index === undefined ? { parentId } : { parentId, index })
}

// Deletes a bookmark or a whole folder, and returns what Undo needs to rebuild it in the same place.
export async function removeNode(node) {
  const [fresh] = await chrome.bookmarks.getSubTree(node.id)
  const undo = { snap: snapshot(fresh), parentId: fresh.parentId, index: fresh.index }
  await (isFolder(fresh) ? chrome.bookmarks.removeTree(fresh.id) : chrome.bookmarks.remove(fresh.id))
  return undo
}

// Rebuilds a deleted subtree (with new ids). If its folder has gone meanwhile, it lands at the end of the bar.
export async function restoreNode({ snap, parentId, index }) {
  let siblings = await chrome.bookmarks.getChildren(parentId).catch(() => null)
  if (!siblings) {
    parentId = BAR_ID
    index = undefined
    siblings = []
  }
  const at = index === undefined ? undefined : Math.min(index, siblings.length)
  await build(snap, parentId, at)
}

async function build(snap, parentId, index) {
  const made = await chrome.bookmarks.create({ parentId, index, title: snap.title, url: snap.url })
  for (const child of snap.children ?? []) await build(child, made.id)
}
