import { useEffect, useRef, useState } from 'react'
import { canDrop, canHold, dropPlace, dropTitle, dropZone, findNode, gapTarget, HOVER_OPEN_MS, isFolder, isPermanent, normalizeUrl } from '../shared/bookmarks.js'
import { addBookmark, moveNode } from '../ui/bookmarkStore.js'

export const DRAG_TYPE = 'application/x-livingos-bookmark'

// The id being dragged from the bar or a dropdown. A drag's data can only be read at the drop, but
// whether a spot will take it has to be known while hovering, so it's kept here too.
let dragging = null

const ours = (e) => e.dataTransfer.types.includes(DRAG_TYPE)
const aLink = (e) => !ours(e) && e.dataTransfer.types.includes('text/uri-list')

// A link dragged in from a web page or the address bar: its URL and the best title on offer.
function droppedLink(dt) {
  const first = dt.getData('text/uri-list').split(/\r?\n/).find((line) => line && !line.startsWith('#'))
  const url = normalizeUrl(first ?? '')
  if (!url) return null
  const html = dt.getData('text/html')
  let text = html ? new DOMParser().parseFromString(html, 'text/html').body.textContent : ''
  if (!text.trim()) {
    const plain = dt.getData('text/plain')
    text = normalizeUrl(plain) === url ? '' : plain
  }
  return { url, title: dropTitle(text, url) }
}

// Drag and drop for one row of bookmarks: the island (axis 'x') or a dropdown (axis 'y').
// Bookmarks split in halves (before/after), folders in quarters with the middle meaning "into";
// holding over a folder's middle calls onHoverFolder so it can open. Chrome's native drag has a
// movement threshold, so a click never moves anything.
export function useBookmarkDrag({ tree, axis, onHoverFolder }) {
  const [indicator, setIndicator] = useState(null) // { id, zone } under the pointer
  const treeRef = useRef(tree)
  treeRef.current = tree
  const hoverRef = useRef(onHoverFolder)
  hoverRef.current = onHoverFolder
  const hold = useRef({ id: null, timer: 0 })

  const stopHold = () => {
    clearTimeout(hold.current.timer)
    hold.current = { id: null, timer: 0 }
  }
  useEffect(() => () => clearTimeout(hold.current.timer), [])
  const clear = () => {
    stopHold()
    setIndicator(null)
  }

  const accepts = (e, place) => (ours(e) ? Boolean(dragging) && canDrop(treeRef.current, dragging, place) : aLink(e) && canHold(treeRef.current, place.parentId))
  const zoneOf = (e, node) => {
    const r = e.currentTarget.getBoundingClientRect()
    return axis === 'x' ? dropZone(e.clientX, r.left, r.width, isFolder(node)) : dropZone(e.clientY, r.top, r.height, isFolder(node))
  }

  const land = (e, place) => {
    e.preventDefault()
    e.stopPropagation()
    clear()
    if (ours(e)) {
      const id = e.dataTransfer.getData(DRAG_TYPE) || dragging
      dragging = null
      if (canDrop(treeRef.current, id, place)) moveNode(id, place).catch(() => {})
    } else {
      const link = droppedLink(e.dataTransfer)
      if (link && canHold(treeRef.current, place.parentId)) addBookmark({ ...place, ...link }).catch(() => {})
    }
  }

  // Hovering at one zone of a node (el is its element, for opening a folder after a hold).
  const hover = (e, node, zone, el) => {
    if (!accepts(e, dropPlace(node, zone))) {
      setIndicator((cur) => (cur?.id === node.id ? null : cur))
      if (hold.current.id === node.id) stopHold()
      return
    }
    e.preventDefault()
    e.dataTransfer.dropEffect = ours(e) ? 'move' : 'copy'
    setIndicator((cur) => (cur?.id === node.id && cur.zone === zone ? cur : { id: node.id, zone }))
    if (zone !== 'into') return stopHold()
    if (hold.current.id === node.id) return
    stopHold()
    hold.current = { id: node.id, timer: setTimeout(() => hoverRef.current?.(node, el), HOVER_OPEN_MS) }
  }

  const over = (node) => (e) => {
    e.stopPropagation() // a refused spot must not fall through to "drop at the end"
    hover(e, node, zoneOf(e, node), e.currentTarget)
  }

  // The gap between two items, where the insertion line is drawn, belongs to the item after it.
  const neighbour = (e) => {
    const els = [...e.currentTarget.querySelectorAll(':scope > [data-id]')]
    const spans = els.map((el) => {
      const r = el.getBoundingClientRect()
      return axis === 'x' ? { start: r.left, end: r.right } : { start: r.top, end: r.bottom }
    })
    const hit = gapTarget(axis === 'x' ? e.clientX : e.clientY, spans)
    const node = hit && findNode(treeRef.current, els[hit.index].dataset.id)
    return node ? { node, zone: hit.zone } : null
  }

  const itemProps = (node) => ({
    draggable: !isPermanent(node),
    onDragStart: (e) => {
      dragging = node.id
      const dt = e.dataTransfer
      dt.setData(DRAG_TYPE, node.id)
      if (node.url) {
        dt.setData('text/uri-list', node.url)
        dt.setData('text/plain', node.url)
      } else dt.setData('text/plain', node.title)
      dt.effectAllowed = 'copyMove'
    },
    onDragEnd: () => {
      dragging = null
      clear()
    },
    onDragEnter: over(node),
    onDragOver: over(node),
    onDragLeave: (e) => {
      if (e.currentTarget.contains(e.relatedTarget)) return
      setIndicator((cur) => (cur?.id === node.id ? null : cur))
      if (hold.current.id === node.id) stopHold()
    },
    onDrop: (e) => land(e, dropPlace(node, zoneOf(e, node))),
  })

  // Empty space in the row: a gap between items goes to the item after it; past the last item, the folder's end.
  const containerProps = (parentId) => {
    const allow = (e) => {
      const near = neighbour(e)
      if (near) return hover(e, near.node, near.zone, null)
      if (!parentId || !accepts(e, { parentId })) return
      e.preventDefault()
      e.dataTransfer.dropEffect = ours(e) ? 'move' : 'copy'
      setIndicator(null)
    }
    return {
      onDragEnter: allow,
      onDragOver: allow,
      onDrop: (e) => {
        const near = neighbour(e)
        const place = near ? dropPlace(near.node, near.zone) : parentId && { parentId }
        if (place && accepts(e, place)) land(e, place)
      },
    }
  }

  return { itemProps, containerProps, indicator }
}
