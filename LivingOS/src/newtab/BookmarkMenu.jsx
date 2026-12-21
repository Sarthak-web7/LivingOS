import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { BAR_ID, findNode, isFolder } from '../shared/bookmarks.js'
import { Popover } from '../ui/Popover.jsx'
import { BookmarkButton } from './BookmarkButton.jsx'
import { isMenuKey, keyRect, menuRect } from './BookmarkContextMenu.jsx'
import { useBookmarkDrag } from './useBookmarkDrag.js'

// A folder's dropdown, hanging from its slot on the island. Subfolders open in place, with a back
// row, instead of flying out sideways. `items` stands in for the folder's children (the » list).
// focus: 'first' puts focus on the first row (opened from the keyboard), 'list' on the list itself.
// onContext(node | null, rect, parentId, element) asks for the right-click menu; null is empty space.
export function BookmarkMenu({ tree, folderId, items, anchor, gap, width, walled, vars, focus = 'list', onClose, onContext }) {
  const [stack, setStack] = useState([folderId])
  const [root, setRoot] = useState(folderId)
  const listRef = useRef(null)
  const pending = useRef(focus) // what to focus once the rows have rendered
  // Rows reorder like the bar; holding a drag over a subfolder opens it in place.
  const drag = useBookmarkDrag({ tree, axis: 'y', onHoverFolder: (node) => drill(node.id, false) })
  const dropAt = (node) => (drag.indicator?.id === node.id ? drag.indicator.zone : undefined)
  if (root !== folderId) {
    // Another folder on the bar took over this dropdown: start again at its top.
    setRoot(folderId)
    setStack([folderId])
    pending.current = 'list'
  }

  // Folders deleted or moved away elsewhere drop out of the path; the bar closes us if the top goes.
  let path = stack[0] === folderId ? stack : [folderId]
  while (path.length > 1 && !findNode(tree, path[path.length - 1])) path = path.slice(0, -1)
  const depth = path.length - 1
  const current = depth ? findNode(tree, path[depth]) : null
  const rows = depth ? (current?.children ?? []) : (items ?? findNode(tree, folderId)?.children ?? [])
  // Where "Add…" from empty space goes: the folder on show, or the bar for the » list.
  const here = findNode(tree, path[depth]) ? path[depth] : BAR_ID
  const context = (node) => (e) => {
    if (!onContext) return
    e.preventDefault()
    e.stopPropagation()
    onContext(node, menuRect(e), here, e.currentTarget)
  }

  const drill = (id, keyboard) => {
    pending.current = keyboard ? 'first' : 'list'
    setStack([...path, id])
  }
  const back = (keyboard) => {
    pending.current = keyboard ? `id:${path[depth]}` : 'list'
    setStack(path.slice(0, -1))
  }

  useLayoutEffect(() => {
    const list = listRef.current
    const want = pending.current
    if (!list || !want) return
    pending.current = null
    const target =
      want === 'first' ? list.querySelector('.bm-row-item, .bm-back')
      : want.startsWith('id:') ? list.querySelector(`.bm-row-item[data-id="${want.slice(3)}"]`)
      : null
    ;(target ?? list).focus({ preventScroll: !target })
  })

  const onKeyDown = (e) => {
    const all = [...listRef.current.querySelectorAll('.bm-back, .bm-row-item')]
    const at = all.indexOf(document.activeElement)
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step && all.length) {
      e.preventDefault()
      const next = at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length
      all[next].focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      all[e.key === 'Home' ? 0 : all.length - 1]?.focus()
    } else if (e.key === 'ArrowRight') {
      const id = document.activeElement?.dataset?.id
      const node = id && findNode(tree, id)
      if (node && isFolder(node)) {
        e.preventDefault()
        drill(id, true)
      }
    } else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && depth) {
      e.preventDefault()
      back(true)
    } else if (isMenuKey(e) && onContext) {
      e.preventDefault()
      const el = document.activeElement
      const node = findNode(tree, el?.dataset?.id) ?? null
      onContext(node, keyRect(node ? el : listRef.current), here, el)
    }
  }

  const label = depth ? current?.title : findNode(tree, folderId)?.title || 'More bookmarks'
  return (
    <Popover
      anchor={anchor}
      gap={gap}
      label={label}
      className={`bm-pop${walled ? ' walled' : ''}`}
      style={{ ...vars, width }}
      onClose={onClose}
    >
      <div
        className="bm-list"
        role="menu"
        tabIndex={-1}
        ref={listRef}
        onKeyDown={onKeyDown}
        onContextMenu={context(null)}
        {...drag.containerProps(here)}
      >
        {depth > 0 && (
          <button type="button" className="bm-back" role="menuitem" onClick={(e) => back(e.detail === 0)}>
            <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="bm-title">{current?.title}</span>
          </button>
        )}
        {rows.length === 0 && <div className="bm-empty">Empty</div>}
        {rows.map((node) =>
          isFolder(node) ? (
            <BookmarkButton
              key={node.id}
              node={node}
              className="bm-row-item"
              role="menuitem"
              onClick={(e) => drill(node.id, e.detail === 0)}
              onContextMenu={context(node)}
              drop={dropAt(node)}
              {...drag.itemProps(node)}
            >
              <ChevronRight className="bm-chev" size={14} strokeWidth={1.5} aria-hidden="true" />
            </BookmarkButton>
          ) : (
            <BookmarkButton
              key={node.id}
              node={node}
              className="bm-row-item"
              role="menuitem"
              onContextMenu={context(node)}
              drop={dropAt(node)}
              {...drag.itemProps(node)}
            />
          ),
        )}
      </div>
    </Popover>
  )
}
