import { ChevronsRight, Plus } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  addPlace,
  BAR_ID,
  barModel,
  directBookmarks,
  findNode,
  fitCount,
  isFolder,
  menuFor,
  MIN_DROP_WIDTH,
  OPEN_ALL_ASK,
  UNDO_MS,
} from '../shared/bookmarks.js'
import { hostOf } from '../shared/sites.js'
import { lookVars } from '../shared/wallpaper.js'
import { openAll, openUrl, removeNode, restoreNode, useBookmarkTree } from '../ui/bookmarkStore.js'
import { ContextMenu, isMenuKey, keyRect, menuRect } from '../ui/ContextMenu.jsx'
import { Toast } from '../ui/Toast.jsx'
import { BookmarkButton } from './BookmarkButton.jsx'
import { BookmarkDialog } from './BookmarkDialog.jsx'
import { BookmarkMenu } from './BookmarkMenu.jsx'
import { useBookmarkDrag } from './useBookmarkDrag.js'
import './bookmarks.css'

const GAP = 8 // between items, as in bookmarks.css
const CHROME = 18 // the island's side padding and borders, as in bookmarks.css
const MORE = 'more' // the » dropdown's id

// The bookmarks bar: Chrome's own bar folder as a strip of glass hanging from the top edge, the window's whole width.
// What doesn't fit goes into »; Other and Mobile bookmarks sit at the right end when they hold anything.
// Folders open a dropdown under their slot; while one is open, hovering another folder switches to it.
export function BookmarksBar({ walled, look, onBusy }) {
  const tree = useBookmarkTree()
  const { bar, other, mobile } = barModel(tree)
  const tail = [other, mobile].filter(Boolean)
  const rowRef = useRef(null)
  const islandRef = useRef(null)
  const measureRef = useRef(null)
  const [room, setRoom] = useState(0)
  const [fonts, setFonts] = useState(0)
  // Widths of every item, the » button and the right end, measured once per tree (and font) change.
  const [sizes, setSizes] = useState({ tree: null, fonts: -1, items: [], more: 0, tail: 0 })
  const stale = Boolean(tree) && (sizes.tree !== tree || sizes.fonts !== fonts)
  const [open, setOpen] = useState(null) // { id, el, gap, focus } for the folder whose dropdown is open
  const [menu, setMenu] = useState(null) // the right-click menu: { node | null, parentId, rect, from }
  const [dialog, setDialog] = useState(null) // { mode, node?, place?, count?, onOpen?, from? }
  const [toast, setToast] = useState(null) // { key, message, undo } after a delete
  const openRef = useRef(null)
  openRef.current = open
  // Holding a drag over a folder opens its dropdown, so it can be dropped at an exact spot inside.
  const drag = useBookmarkDrag({ tree, axis: 'x', onHoverFolder: (node, el) => el.isConnected && show(node.id, el, 'list') })

  useLayoutEffect(() => {
    if (!stale) return
    const box = measureRef.current
    const w = (el) => (el ? Math.ceil(el.getBoundingClientRect().width) : 0)
    setSizes({
      tree,
      fonts,
      items: [...box.querySelectorAll('[data-m="item"]')].map(w),
      more: w(box.querySelector('[data-m="more"]')),
      tail: w(box.querySelector('[data-m="tail"]')),
    })
    setRoom(rowRef.current.clientWidth)
  })

  useEffect(() => {
    const row = rowRef.current
    const ro = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width))
    ro.observe(row)
    const remeasure = () => setFonts((n) => n + 1)
    document.fonts?.addEventListener('loadingdone', remeasure)
    return () => {
      ro.disconnect()
      document.fonts?.removeEventListener('loadingdone', remeasure)
    }
  }, [])

  const tailRoom = tail.length ? sizes.tail + GAP : 0
  // Right after the bar gains or loses a bookmark its widths are unmeasured for one (unpainted) render.
  // That render keeps the last count, so » keeps its list and an open » stays open.
  const lastCount = useRef(Infinity)
  const measured = sizes.items.length === bar.length
  const count = measured ? fitCount(sizes.items, room - CHROME - tailRoom, GAP, sizes.more) : Math.min(lastCount.current, bar.length)
  if (measured) lastCount.current = count
  const shown = bar.slice(0, count)
  const hidden = bar.slice(count)

  // A dropdown whose folder was deleted (or whose » emptied) closes without a fuss.
  const openLive = open && (open.id === MORE ? hidden.length > 0 : Boolean(findNode(tree, open.id)))
  useEffect(() => {
    if (open && !openLive) setOpen(null)
  }, [open, openLive])

  // Closing puts focus back on the slot when it was in the dropdown (Esc), not when you clicked away.
  const close = useCallback(() => {
    const el = openRef.current?.el
    const a = document.activeElement
    if (el?.isConnected && (!a || a === document.body || a.closest?.('.bm-pop'))) el.focus({ preventScroll: true })
    setOpen(null)
  }, [])

  // The island reflows on resize, so a dropdown would point at the wrong place: Chrome closes it too.
  useEffect(() => {
    if (!open) return
    addEventListener('resize', close)
    return () => removeEventListener('resize', close)
  }, [open, close])

  const busy = Boolean(open || menu || dialog)
  useEffect(() => {
    onBusy?.(busy)
  }, [busy, onBusy])
  useEffect(() => () => onBusy?.(false), [onBusy])

  const show = (id, el, focus) => {
    const gap = islandRef.current.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
    setOpen({ id, el, gap, focus })
  }
  // Props for anything that opens a dropdown: folders on the bar, », Other and Mobile.
  const slot = (id) => ({
    'aria-haspopup': 'menu',
    'aria-expanded': open?.id === id,
    onClick: (e) => (open?.id === id ? close() : show(id, e.currentTarget, e.detail === 0 ? 'first' : 'list')),
    onPointerEnter: (e) => open && open.id !== id && show(id, e.currentTarget, 'list'),
  })
  const itemClass = (id) => `bm-item${open?.id === id ? ' open' : ''}`

  // ---- The right-click menu and what it does ----
  const vars = walled ? lookVars(look) : undefined
  const showMenu = (node, rect, parentId, from) => setMenu({ node, parentId: node?.parentId ?? parentId, rect, from })
  const contextProps = (node) => ({
    onContextMenu: (e) => {
      e.preventDefault()
      e.stopPropagation()
      showMenu(node, menuRect(e), BAR_ID, e.currentTarget)
    },
    onKeyDown: (e) => {
      if (!isMenuKey(e)) return
      e.preventDefault()
      showMenu(node, keyRect(e.currentTarget), BAR_ID, e.currentTarget)
    },
  })
  const menuRef = useRef(null)
  menuRef.current = menu
  // Esc puts focus back where the menu came from; a click elsewhere leaves it where you clicked.
  const closeMenu = useCallback(() => {
    const from = menuRef.current?.from
    if (from?.isConnected && document.activeElement?.closest?.('.ctx')) from.focus({ preventScroll: true })
    setMenu(null)
  }, [])
  // A dialog takes over from any dropdown, as Chrome's do.
  const showDialog = (d) => {
    setOpen(null)
    setDialog(d)
  }
  const closeDialog = () => {
    if (dialog?.from?.isConnected) dialog.from.focus({ preventScroll: true })
    setDialog(null)
  }
  const openFolder = (folder, where, from) => {
    const urls = directBookmarks(folder).map((n) => n.url)
    if (urls.length > OPEN_ALL_ASK) showDialog({ mode: 'open-all', count: urls.length, onOpen: () => openAll(urls, where), from })
    else openAll(urls, where)
  }
  const remove = async (node) => {
    try {
      const undo = await removeNode(node)
      setToast({ key: Date.now(), message: `Deleted ‘${node.title || hostOf(node.url) || node.url}’`, undo })
    } catch {
      // Already gone (deleted in another window).
    }
  }
  const undo = () => {
    restoreNode(toast.undo).catch(() => {})
    setToast(null)
  }
  // Ctrl+Z too while the note shows: it says the last thing done was this, not a change to a task.
  const undoRef = useRef(undo)
  undoRef.current = undo
  useEffect(() => {
    if (!toast) return
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.target.closest?.('input:not([data-idle]), textarea')) return
      e.preventDefault()
      e.stopPropagation()
      undoRef.current()
    }
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [toast])

  const pick = ({ id }) => {
    const { from, parentId } = menu
    const node = menu.node && (findNode(tree, menu.node.id) ?? menu.node)
    setMenu(null)
    const place = addPlace(node, parentId)
    if (id === 'open-tab' || id === 'open-window') openUrl(node.url, id === 'open-tab' ? 'tab' : 'window')
    else if (id === 'open-all' || id === 'open-all-window') openFolder(node, id === 'open-all' ? 'tab' : 'window', from)
    else if (id === 'copy') navigator.clipboard.writeText(node.url).catch(() => {})
    else if (id === 'delete') remove(node)
    else if (id === 'manager') chrome.tabs.create({ url: 'chrome://bookmarks' })
    else if (id === 'edit' || id === 'rename') showDialog({ mode: id, node, from })
    else if (id === 'add' || id === 'add-folder') showDialog({ mode: id, place, from })
  }

  const barButton = (node) => (
    <BookmarkButton
      key={node.id}
      node={node}
      className={itemClass(node.id)}
      drop={drag.indicator?.id === node.id ? drag.indicator.zone : undefined}
      {...(isFolder(node) ? slot(node.id) : {})}
      {...contextProps(node)}
      {...drag.itemProps(node)}
    />
  )

  const tailItems = (measure) => (
    <div className="bm-tail" data-m={measure ? 'tail' : undefined}>
      <span className="bm-split" aria-hidden="true" />
      {tail.map((node) => (measure ? <BookmarkButton key={node.id} node={node} tabIndex={-1} /> : barButton(node)))}
    </div>
  )

  return (
    <div className="bm-row" ref={rowRef}>
      {tree && (
        <nav
          className="bm-island"
          aria-label="Bookmarks"
          ref={islandRef}
          {...drag.containerProps(BAR_ID)}
          onContextMenu={(e) => {
            e.preventDefault()
            showMenu(null, menuRect(e), BAR_ID, null)
          }}
        >
          {bar.length === 0 && (
            <button type="button" className="bm-item bm-add" onClick={(e) => showDialog({ mode: 'add', place: { parentId: BAR_ID }, from: e.currentTarget })}>
              <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="bm-title">Add bookmark</span>
            </button>
          )}
          {shown.map((node) => barButton(node))}
          {hidden.length > 0 && (
            <button type="button" className={`${itemClass(MORE)} bm-more`} title="More bookmarks" aria-label="More bookmarks" {...slot(MORE)}>
              <ChevronsRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
          {tail.length > 0 && tailItems(false)}
        </nav>
      )}
      {stale && (
        <div className="bm-measure" ref={measureRef} aria-hidden="true">
          <div>
            {bar.map((node) => (
              <BookmarkButton key={node.id} node={node} data-m="item" tabIndex={-1} />
            ))}
            <span className="bm-item bm-more" data-m="more" />
            {tail.length > 0 && tailItems(true)}
          </div>
        </div>
      )}
      {openLive && (
        <BookmarkMenu
          tree={tree}
          folderId={open.id}
          items={open.id === MORE ? hidden : undefined}
          anchor={open.el}
          gap={open.gap}
          width={Math.max(open.el.offsetWidth, MIN_DROP_WIDTH)}
          walled={walled}
          vars={vars}
          focus={open.focus}
          onClose={close}
          onContext={showMenu}
        />
      )}
      {menu && <ContextMenu label="Bookmark actions" items={menuFor(menu.node)} rect={menu.rect} walled={walled} vars={vars} onPick={pick} onClose={closeMenu} />}
      {dialog && <BookmarkDialog {...dialog} onClose={closeDialog} />}
      {toast && <Toast key={toast.key} message={toast.message} action="Undo" onAction={undo} ms={UNDO_MS} onDone={() => setToast(null)} />}
    </div>
  )
}
