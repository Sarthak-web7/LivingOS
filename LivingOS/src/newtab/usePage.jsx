import { useCallback, useEffect, useRef, useState } from 'react'
import { saveNtp } from '../shared/ntp.js'
import { pageMenu, partName, startRows } from '../shared/pageMenu.js'
import { todayTasks } from '../shared/tasks.js'
import { lookVars, wallpaperAfter } from '../shared/wallpaper.js'
import { ContextMenu, keyRect, menuRect } from '../ui/ContextMenu.jsx'
import { go } from '../ui/hooks.js'
import { useShortcuts } from './useShortcuts.js'

// Where Chrome's own menu stays: links, text boxes, and whatever lies over the page.
const CHROMES = 'a[href], input, textarea, select, [contenteditable], .popover, .dialog-backdrop, .sheet-backdrop, .toast'

// What the three pages share: the menu on empty space, the keys that work everywhere, and a way for the page
// to open menus of its own. `act` is useTaskActions'. `run` holds what the page does by id, for the keys and
// for the rows of its menu alike: 'new-task', 'customize', 'settings' and 'shortcuts' at least, and the keys only it
// has. `own` are its groups in the menu; `pointed()` the id of the task the timer key would start.
export function usePage({ page, data, act, walled, look, run, own = [], pointed = () => null, through }) {
  const { ntp, timer, tasks, today } = data
  const { plan, offer, runTimer } = act
  const [menu, setMenu] = useState(null) // { key, label, items, rect, onPick, from, slot }
  const startable = todayTasks(tasks, today).filter((t) => !t.done)

  // Opens at the pointer, or at a rect. `onPick(row, inside, rect)`. `slot` is the empty time it's for, to mark there.
  function openMenu(where, label, items, onPick, { slot } = {}) {
    const rect = where instanceof DOMRect ? where : menuRect(where)
    where.preventDefault?.()
    where.stopPropagation?.()
    if (items.length) setMenu({ key: Date.now(), label, items, rect, onPick, slot, from: document.activeElement })
  }
  // The focus goes back where it was, unless a click has moved it on.
  const current = useRef(null)
  current.current = menu
  const closeMenu = useCallback(() => {
    const from = current.current?.from
    if (from?.isConnected && from !== document.body && document.activeElement?.closest('.ctx')) from.focus({ preventScroll: true })
    setMenu(null)
  }, [])

  // Never switches tasks: a timer that's on is paused or resumed, whatever the mouse is on.
  function timerKey() {
    if (timer) return void runTimer(timer.runningSince ? 'pause' : 'resume')
    const id = pointed()
    if (startable.some((t) => t.id === id)) return void runTimer('start', id)
    if (!startable.length) return plan.say('No open tasks today')
    const button = document.querySelector('.ds-timer')
    openMenu(button ? keyRect(button) : new DOMRect(innerWidth / 2 - 120, innerHeight / 4, 0, 0), 'Start the timer for', startRows(startable), ({ arg }) => runTimer('start', arg))
  }
  async function nextWallpaper() {
    const before = ntp.wallpaper
    const next = wallpaperAfter(before)
    await saveNtp({ wallpaper: next.id })
    offer(next.name, () => saveNtp({ wallpaper: before }))
  }
  async function showPart(key, on) {
    await saveNtp({ [key]: on })
    offer(`${partName(key)} ${on ? 'shown' : 'hidden'}`, () => saveNtp({ [key]: !on }))
  }

  const does = {
    home: () => go('/'),
    plan: () => go('/plan'),
    time: () => go('/time'),
    timer: timerKey,
    wallpaper: nextWallpaper,
    undo: () => (plan.undoLabel ? void plan.undo() : false),
    redo: () => (plan.redoLabel ? void plan.redo() : false),
    ...run,
  }
  useShortcuts(page, does, { through })

  // Also what the menu on the numbers beside the search picks: it has the timer's rows too.
  function onPagePick(row) {
    const rows = {
      timer: () => runTimer('start', row.arg),
      pause: () => runTimer('pause'),
      resume: () => runTimer('resume'),
      stop: () => runTimer('stop'),
      part: () => showPart(row.arg, !row.checked),
      header: () => saveNtp({ header: row.arg }),
    }
    ;(rows[row.id] ?? does[row.id])?.()
  }

  // On the whole window: the page's own box is narrower than the photo.
  const onEmpty = useRef(null)
  onEmpty.current = (e) => {
    if (e.defaultPrevented || e.target.closest?.(CHROMES) || !getSelection().isCollapsed) return
    openMenu(e, 'Page actions', pageMenu({ page, ntp, timer, startable, undo: plan.undoLabel, redo: plan.redoLabel, own }), onPagePick)
  }
  useEffect(() => {
    const onMenu = (e) => onEmpty.current(e)
    addEventListener('contextmenu', onMenu)
    return () => removeEventListener('contextmenu', onMenu)
  }, [])

  const layer = menu && (
    <ContextMenu
      key={menu.key}
      label={menu.label}
      items={menu.items}
      rect={menu.rect}
      walled={walled}
      vars={walled ? lookVars(look) : undefined}
      onPick={(row, inside) => {
        closeMenu()
        menu.onPick(row, inside, menu.rect)
      }}
      onClose={closeMenu}
    />
  )

  return { menu, openMenu, onPagePick, showPart, startable, layer }
}
