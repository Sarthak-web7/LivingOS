import { AlignLeft, ArrowLeft, Check, ChevronLeft, ChevronRight, Ellipsis, Flag, Hash, Pencil, Play, Plus, Redo2, Repeat, Trash2, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { addDays, hmToMin, longDate, parseKey, weekOf } from '../shared/dates.js'
import { duration, estimate, hm } from '../shared/format.js'
import { lockText } from '../shared/lock.js'
import { blockLength, canMarkDone, columnAt, DAY_MIN, DEFAULT_BLOCK, doneEarly, elapsed, layoutDay, minLabel, saidLater, SNAP, snap } from '../shared/plan.js'
import { clampShift, copyMoves, patchEach } from '../shared/planEdit.js'
import { blockMenu, dayMenu, slotMenu } from '../shared/planMenu.js'
import { saveRitual } from '../shared/ritual.js'
import { keysOf } from '../shared/shortcuts.js'
import { send } from '../shared/store.js'
import { daysLeft, isUrgent, leftText } from '../shared/tally.js'
import { addTask, canRepeat, parseQuickAdd, repeatDays, repeatTask, sessionDays, todayTasks, toPlace, untimedTasks } from '../shared/tasks.js'
import { lookVars } from '../shared/wallpaper.js'
import { ColorSwatches } from '../ui/ColorSwatches.jsx'
import { ContextMenu, keyRect, menuRect } from '../ui/ContextMenu.jsx'
import { Calendar, DateButton, dayText } from '../ui/DatePicker.jsx'
import { go, useNow } from '../ui/hooks.js'
import { Popover } from '../ui/Popover.jsx'
import { PRIORITIES, PriorityIcon } from '../ui/Priority.jsx'
import { REPEAT_TIP, RepeatDays } from '../ui/RepeatDays.jsx'
import { BookmarksBar } from './BookmarksBar.jsx'
import { CustomizePanel } from './Customize.jsx'
import { BusyEvent } from './Schedule.jsx'
import { SettingsPanel } from './Settings.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { TopNav } from './TopNav.jsx'
import { usePage } from './usePage.jsx'
import { useTaskActions } from './useTaskActions.jsx'
import { GlassDefs, useWallpaper } from './Wallpaper.jsx'
import '../ui/events.css'
import './ntp.css'
import './planner.css'
import './tasks.css'
import './wallpaper.css'

const HOUR = 52 // px per hour
const px = (min) => (min * HOUR) / 60
const DRAG_TYPE = 'text/x-livingos-task'
const VIEW_KEY = 'livingos.planView'
const DRAG_PX = 4 // a press that moves less than this is a click
const NONE = new Set()
const noop = () => {}
const isMod = (e) => e.ctrlKey || e.metaKey

// The day to open on and the task to pick there, when another page's Show in Plan asked: '#/plan?day=…&task=…'.
function asked() {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
  return { day: q.get('day'), task: q.get('task') }
}

// Plan your days the way you'd fill a calendar: drag on the grid to make a block, drag a task in
// from the side, drag a block to move it (to another day, in the week), pull its bottom edge to
// make it longer. Right-click anything for what else you can do with it (planMenu.js); Ctrl or
// Shift click picks several blocks, and every change can be undone (useTaskActions.jsx). One day
// at a time, or the whole week. Busy time from Google Calendar sits in grey beside your blocks. It
// sits on the new tab's photo and glass, under the same bookmarks bar and top bar, and Customize
// and Settings open over it as they do over the new tab.
export function Planner({ data, onShortcuts }) {
  const { tasks, settings, today, timer, busy, ntp } = data
  const [panel, setPanel] = useState(null) // 'customize' | 'settings'
  const [preview, setPreview] = useState({}) // look changes while a Customize slider is being dragged
  const { walled, look } = useWallpaper(ntp, preview)
  const previewLook = useCallback((patch) => setPreview((p) => (patch ? { ...p, ...patch } : {})), [])
  const closePanel = useCallback(() => {
    setPanel(null)
    setPreview({})
  }, [])
  const now = useNow(10_000)
  const [from] = useState(asked)
  const [day, setDay] = useState(from.day ?? today)
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === 'day' ? 'day' : 'week'))
  const [dialog, setDialog] = useState(null) // TaskDialog: { task } or { initial }
  const [quick, setQuick] = useState(null) // a new block waiting for a title: { col, start, end, rect }
  const [detail, setDetail] = useState(null) // { id, rect }
  const [drag, setDrag] = useState(null)
  const [hover, setHover] = useState(null) // a task dragged in from the side: { col, start, end }
  const [refused, setRefused] = useState('') // why a running locked block didn't move, for 3 s
  const refusedTimer = useRef(0)
  const [picked, setPicked] = useState(NONE) // the ids of the blocks picked
  const [menu, setMenu] = useState(null) // the right-click menu: { kind: 'block' | 'slot' | 'day', key, rect, ids | day, col, start }
  const pointer = useRef(null) // where the pointer is over the days, for Ctrl+V
  const dragRef = useRef(null)
  const lane = useRef(null)
  const scroller = useRef(null)

  const days = view === 'week' ? weekOf(day) : [day]
  const todayCol = days.indexOf(today)
  const act = useTaskActions({ data, now, onEdit: (task) => setDialog({ task }), onPicked: (ids) => setPicked(new Set(ids)), onRefused })
  const { plan, at, nowMin, filled, cut, remove, mark, pickMade } = act
  const startMin = hmToMin(settings.dayStart)
  const endMin = Math.max(hmToMin(settings.dayEnd), startMin + 60)
  const laid = days.map((d) => layoutDay(tasks, busy, d))
  const columns = laid.map((l) => l.blocks)
  const plannedMin = columns.flat().reduce((s, b) => s + b.end - b.start, 0)
  const marks = new Set(tasks.filter((t) => t.start && t.day).map((t) => t.day))

  // Tasks waiting for a new time: blocks missed before the picked day. A missed session of a repeated
  // task isn't one: its next is planned.
  const unplaced = toPlace(tasks, day)
  // Tasks to do whenever, with a tick; today's done ones stay, last, as on the new tab.
  const untimed = day === today ? todayTasks(tasks, today).filter((t) => !t.start) : untimedTasks(tasks, day)
  const later = tasks.filter((t) => !t.done && !t.start && (!t.day || t.day > day))
  const sortList = (list) => [...list].sort((a, b) => a.priority - b.priority || (a.due ?? '9').localeCompare(b.due ?? '9') || a.order - b.order)

  useEffect(() => {
    document.title = 'Plan'
  }, [])

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view)
  }, [view])

  // Blocks out of sight aren't picked: Delete would take them unseen.
  useEffect(() => {
    setPicked(NONE)
  }, [day, view])

  // The one asked for is picked, and the address says just Plan again.
  useEffect(() => {
    if (from.task) setPicked(new Set([from.task]))
    if (from.day) history.replaceState(null, '', '#/plan')
  }, [from])

  // Open on the task asked for, on the start of the day, or a little before now.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const wanted = day === from.day && tasks.find((t) => t.id === from.task)
    const target = wanted?.start ? hmToMin(wanted.start) - 120 : todayCol >= 0 && nowMin > startMin + 120 ? nowMin - 120 : startMin - 30
    el.scrollTop = Math.max(px(target), 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, view])

  const laneRect = () => lane.current.getBoundingClientRect()
  const minuteAt = (clientY) => ((clientY - laneRect().top) / HOUR) * 60
  const slotAt = (clientY) => Math.min(Math.max(Math.floor(minuteAt(clientY) / SNAP) * SNAP, 0), DAY_MIN - SNAP)
  const colAt = (clientX) => {
    const r = laneRect()
    return columnAt(clientX - r.left, r.width, days.length)
  }
  // Popovers sit beside the start of a block, not beside a whole wide day.
  const beside = (rect) => new DOMRect(rect.left, rect.top, Math.min(rect.width, 280), rect.height)
  const slotRect = (col, start, end) => {
    const r = laneRect()
    const w = r.width / days.length
    return beside(new DOMRect(r.left + col * w, r.top + px(start), w, px(end - start)))
  }
  const setDragBoth = (d) => {
    dragRef.current = d
    setDrag(d)
  }
  const closePops = () => {
    setQuick(null)
    setDetail(null)
  }

  function shift(n) {
    closePops()
    setDay(addDays(day, n * (view === 'week' ? 7 : 1)))
  }

  // ----- Pointer: make, move and stretch blocks -----
  function onLaneDown(e) {
    if (e.button !== 0 || e.target.closest('.evt')) return
    const col = colAt(e.clientX)
    const anchor = slotAt(e.clientY)
    lane.current.setPointerCapture(e.pointerId)
    closePops()
    setPicked(NONE)
    // With several picked, a click only lets them go.
    setDragBoth({ kind: 'create', col, anchor, start: anchor, end: anchor + SNAP, moved: false, lets: picked.size > 1 })
  }

  function onBlockDown(e, b, col) {
    if (e.button !== 0) return
    e.stopPropagation()
    lane.current.setPointerCapture(e.pointerId)
    const resize = e.target.closest('.plan-resize')
    setQuick(null)
    // One of several picked takes the others with it.
    const all = columns.flatMap((list, c) => list.map((x) => ({ task: x.task, start: x.start, end: x.end, col: c })))
    const together = !resize && picked.has(b.task.id)
    setDragBoth({
      kind: resize ? 'resize' : 'move',
      id: b.task.id,
      el: e.currentTarget,
      items: all.filter((i) => (together ? picked.has(i.task.id) : i.task.id === b.task.id)),
      col,
      offset: minuteAt(e.clientY) - b.start,
      start: b.start,
      end: b.end,
      by: 0, // minutes
      over: 0, // columns
      x: e.clientX,
      y: e.clientY,
      moved: false,
    })
  }

  function onLaneMove(e) {
    pointer.current = { x: e.clientX, y: e.clientY }
    const d = dragRef.current
    if (!d) return
    if (d.kind !== 'create' && !d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_PX) return
    const min = minuteAt(e.clientY)
    if (d.kind === 'create') {
      const at = Math.min(Math.max(Math.floor(min / SNAP) * SNAP, 0), DAY_MIN - SNAP)
      const start = Math.min(d.anchor, at)
      const end = Math.max(d.anchor, at) + SNAP
      if (start !== d.start || end !== d.end) setDragBoth({ ...d, start, end, moved: true })
    } else if (d.kind === 'move') {
      const cols = d.items.map((i) => i.col)
      const by = clampShift(d.items, snap(min - d.offset) - d.start)
      const over = Math.min(Math.max(colAt(e.clientX) - d.col, -Math.min(...cols)), days.length - 1 - Math.max(...cols))
      const copy = isMod(e) || e.altKey
      const moved = d.moved || by !== 0 || over !== 0
      if (by !== d.by || over !== d.over || copy !== d.copy) setDragBoth({ ...d, by, over, copy, moved })
    } else if (d.kind === 'resize') {
      const end = Math.min(Math.max(snap(min), d.start + SNAP), DAY_MIN)
      if (end !== d.end) setDragBoth({ ...d, end, moved: true })
    }
  }

  // A change a running locked block refused: the block stays where it was, and the bar says why.
  function onRefused(refusal) {
    clearTimeout(refusedTimer.current)
    setRefused(lockText(refusal))
    refusedTimer.current = setTimeout(() => setRefused(''), 3000)
  }

  function onLaneUp(e) {
    const d = dragRef.current
    if (!d) return
    setDragBoth(null)
    if (d.kind === 'create') {
      if (d.lets && !d.moved) return
      const end = d.moved ? d.end : Math.min(d.start + DEFAULT_BLOCK, DAY_MIN)
      setQuick({ col: d.col, start: d.start, end, rect: slotRect(d.col, d.start, end) })
    } else if (!d.moved) {
      if (isMod(e) || e.shiftKey) return toggle(d.id)
      setPicked(new Set([d.id]))
      setDetail({ id: d.id, rect: beside(d.el.getBoundingClientRect()) })
    } else if (d.kind === 'resize') {
      plan.edit('length change', (list, at) => patchEach(list, { [d.id]: { estimate: d.end - d.start } }, at))
    } else if (d.by || d.over) {
      const moves = Object.fromEntries(d.items.map((i) => [i.task.id, { start: minLabel(i.start + d.by), day: days[i.col + d.over] }]))
      if (isMod(e) || e.altKey) plan.edit('copy', (list, at) => copyMoves(list, moves, at)).then(pickMade)
      else plan.edit('move', (list, at) => patchEach(list, moves, at))
    }
  }

  // ----- Picking blocks, and what the menus and keys do with them -----
  const onShow = columns.flat().map((b) => b.task.id)
  const pickedTasks = tasks.filter((t) => picked.has(t.id))

  function toggle(id) {
    closePops()
    setPicked((p) => {
      const next = new Set(p)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  const openMenu = (e, m) => {
    e.preventDefault()
    e.stopPropagation()
    closePops()
    setMenu({ ...m, key: Date.now(), rect: menuRect(e) })
  }
  const onBlockMenu = (e, id) => {
    const ids = picked.has(id) ? [...picked] : [id]
    if (!picked.has(id)) setPicked(new Set(ids))
    openMenu(e, { kind: 'block', ids })
  }

  function onLaneMenu(e) {
    if (e.target.closest('.evt')) return // a Google event keeps Chrome's menu, for its link
    setPicked(NONE)
    const col = colAt(e.clientX)
    openMenu(e, { kind: 'slot', day: days[col], col, start: slotAt(e.clientY) })
  }

  const blocksOf = (key) => tasks.filter((t) => t.day === key && t.start).map((t) => t.id)

  function menuRows() {
    if (menu.kind === 'day') return dayMenu({ day: menu.day, all: tasks, clip: plan.clip, at, shown: days.includes(menu.day) })
    if (menu.kind === 'slot') return slotMenu({ day: menu.day, all: tasks, clip: plan.clip, at, undo: plan.undoLabel, redo: plan.redoLabel, count: onShow.length })
    const list = tasks.filter((t) => menu.ids.includes(t.id))
    return list.length ? blockMenu({ tasks: list, all: tasks, filled, at, timer, gated: settings.sites }) : []
  }

  function onPick(row, inside) {
    const { kind, ids, rect, day: key, col, start } = menu
    setMenu(null)
    closePops()
    if (kind === 'block') return act.doTasks(row, inside, ids, rect)
    const does = {
      new: () => {
        const end = Math.min(start + DEFAULT_BLOCK, DAY_MIN)
        setQuick({ col, start, end, rect: slotRect(col, start, end) })
      },
      'open-day': () => {
        setDay(key)
        setView('day')
      },
      'new-task': () => setDialog({ initial: { day: key } }),
      'select-all': () => setPicked(new Set(onShow)),
      'select-day': () => setPicked(new Set(blocksOf(key))),
    }
    if (does[row.id]) does[row.id]()
    else act.doDay(row, inside, { day: key, start }, rect)
  }

  // What the keys do here (shared/shortcuts.js). Each gives what to do, or nothing when there's nothing to do it to.
  const ids = pickedTasks.map((t) => t.id)
  const some = (fn) => (ids.length ? fn : null)
  const keys = {
    'new-task': () => () => setDialog({ initial: { day } }),
    customize: () => () => setPanel('customize'),
    settings: () => () => setPanel('settings'),
    shortcuts: () => onShortcuts,
    undo: () => plan.undoLabel && plan.undo,
    redo: () => plan.redoLabel && plan.redo,
    'select-all': () => () => setPicked(new Set(onShow)),
    copy: () => getSelection().isCollapsed && some(() => act.take(ids, 'copy')), // not with text picked in a card
    cut: () => getSelection().isCollapsed && some(() => act.take(ids, 'cut')),
    paste: () => {
      const p = pointer.current
      return plan.clip && (() => act.paste(p ? { day: days[colAt(p.x)], start: slotAt(p.y) } : { day }))
    },
    duplicate: () => some(() => act.again(ids)),
    done: () => some(() => act.toggleDone(ids)),
    delete: () => some(() => remove(ids)),
    edit: (e) => ids.length === 1 && !e.target.closest?.('button, a') && (() => setDialog({ task: pickedTasks[0] })),
    'let-go': () =>
      (ids.length > 0 || cut.size > 0) &&
      (() => {
        setPicked(NONE)
        if (cut.size) plan.setClip(null)
      }),
    today: () => () => setDay(today),
    day: () => () => setView('day'),
    week: () => () => setView('week'),
    prev: () => () => shift(-1),
    next: () => () => shift(1),
  }
  const page = usePage({
    page: 'plan',
    data,
    act,
    walled,
    look,
    run: Object.fromEntries(
      Object.entries(keys).map(([id, pick]) => [
        id,
        (e) => {
          const does = !dragRef.current && pick(e)
          if (!does) return false
          closePops()
          does()
        },
      ]),
    ),
    own: [[{ id: 'today', label: 'Today', keys: keysOf('today', 'plan'), disabled: day === today }]],
    pointed: () => ids[0],
    through: '.detail-pop',
  })

  // ----- Drag a task in from the side -----
  function onDragOver(e) {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
    e.preventDefault()
    const col = colAt(e.clientX)
    const start = slotAt(e.clientY)
    if (hover?.start !== start || hover?.col !== col) setHover({ col, start, end: Math.min(start + DEFAULT_BLOCK, DAY_MIN) })
  }

  function onDrop(e) {
    const id = e.dataTransfer.getData(DRAG_TYPE)
    setHover(null)
    if (!id) return
    e.preventDefault()
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    const col = colAt(e.clientX)
    const start = slotAt(e.clientY)
    const len = Math.min(task.estimate || DEFAULT_BLOCK, DAY_MIN - start)
    plan.edit('move', (list, m) => patchEach(list, { [id]: { day: days[col], start: minLabel(start), estimate: len } }, m))
  }

  async function finish() {
    if (todayCol >= 0) await saveRitual({ planned: today })
    go('/')
  }

  const slot = menu?.kind === 'slot' ? { ...menu, end: Math.min(menu.start + DEFAULT_BLOCK, DAY_MIN) } : null
  const ghost = drag?.kind === 'create' ? drag : (quick ?? hover ?? slot)
  // The blocks under the pointer, where they'd land. Copies leave theirs in place.
  const moving = !drag?.moved || drag.kind === 'create' ? [] : drag.kind === 'resize' ? [{ ...drag.items[0], end: drag.end }] : drag.items.map((i) => ({ ...i, start: i.start + drag.by, end: i.end + drag.by, col: i.col + drag.over }))
  const lifted = new Set(drag?.copy ? [] : moving.map((i) => i.task.id))
  const detailTask = detail && tasks.find((t) => t.id === detail.id)
  const hours = Array.from({ length: 24 }, (_, h) => h)
  const first = parseKey(days[0])
  const last = parseKey(days[days.length - 1])
  const title =
    view === 'day'
      ? longDate(first)
      : first.getMonth() === last.getMonth()
        ? first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
        : `${first.toLocaleDateString('en-GB', { month: 'short' })} – ${last.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`

  const openPanel = (name) => {
    closePops()
    setPanel(name)
  }

  // A task beside the days, in any of its lists.
  const sideItem = (t, more) => (
    <PlanItem
      key={t.id}
      task={t}
      today={today}
      picked={picked.has(t.id)}
      cut={cut.has(t.id)}
      onOpen={(e) => (isMod(e) || e.shiftKey ? toggle(t.id) : setDialog({ task: t }))}
      onMenu={(e) => onBlockMenu(e, t.id)}
      onDragDone={() => setHover(null)}
      {...more}
    />
  )

  // `ntp` shares the new tab's glass, photo text and bookmarks styles (wallpaper.css, bookmarks.css).
  return (
    <div className={`planner ntp view-${view}${walled ? ' walled' : ''}${walled && look.bend ? ' bend' : ''}${ntp.bookmarks ? ' with-bar' : ''}`}>
      {walled && <GlassDefs />}
      {ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={noop} />}
      <header className="top">
        <a className="link page-back" href="#/">
          <ArrowLeft size={14} strokeWidth={1.5} /> Home
        </a>
        <TopNav current="plan" data={data} onCustomize={() => openPanel('customize')} onSettings={() => openPanel('settings')} onMenu={page.openMenu} offer={act.offer} />
      </header>

      <aside className="pl-side" aria-label="Plan">
        <button className="pl-new" onClick={() => setDialog({ initial: { day } })}>
          <Plus size={16} strokeWidth={1.75} /> New task
        </button>

        <Calendar
          value={day}
          today={today}
          marks={marks}
          onChange={(key) => {
            closePops()
            setDay(key)
          }}
          onMenu={(e, key) => openMenu(e, { kind: 'day', day: key })}
        />

        <section className="pl-section" aria-label="Tasks to place">
          <div className="pl-section-head">
            <span className="label">To place</span>
            <span className="num muted small">{unplaced.length}</span>
            <span className="grow" />
            <span className="muted small">{dayText(day, today)}</span>
          </div>
          <div className="pl-list">
            {sortList(unplaced).map((t) => sideItem(t))}
            {!unplaced.length && <p className="pl-empty muted small">Nothing left to place</p>}
          </div>
        </section>

        {untimed.length > 0 && (
          <section className="pl-section" aria-label="Untimed">
            <div className="pl-section-head">
              <span className="label">Untimed</span>
              <span className="num muted small">{untimed.filter((t) => !t.done).length}</span>
            </div>
            <div className="pl-list">
              {untimed.map((t) => sideItem(t, { onDone: () => mark([t.id], !t.done) }))}
            </div>
          </section>
        )}

        {later.length > 0 && (
          <section className="pl-section" aria-label="Later">
            <div className="pl-section-head">
              <span className="label">Later</span>
              <span className="num muted small">{later.length}</span>
            </div>
            <div className="pl-list">
              {sortList(later).map((t) => sideItem(t))}
            </div>
          </section>
        )}
      </aside>

      <main className="pl-main">
        <header className="pl-bar">
          <button className="chip" disabled={day === today} onClick={() => (closePops(), setDay(today))}>
            Today
          </button>
          <div className="pl-arrows">
            <button className="icon-btn" aria-label={view === 'week' ? 'Previous week' : 'Previous day'} onClick={() => shift(-1)}>
              <ChevronLeft size={18} strokeWidth={1.75} />
            </button>
            <button className="icon-btn" aria-label={view === 'week' ? 'Next week' : 'Next day'} onClick={() => shift(1)}>
              <ChevronRight size={18} strokeWidth={1.75} />
            </button>
          </div>
          <h1 className="pl-title">{title}</h1>
          <span className="grow" />
          {pickedTasks.length > 1 ? (
            <span className="small pl-picked">
              <span className="num">{pickedTasks.length}</span> selected
            </span>
          ) : (
            <span className="muted small pl-sum">
              <span className="num">{duration(plannedMin * 60)}</span> planned
            </span>
          )}
          <div className="pl-arrows">
            <button className="icon-btn" aria-label="Undo" data-tip={`Undo${plan.undoLabel ? ` ${plan.undoLabel}` : ''}, Ctrl+Z`} disabled={!plan.undoLabel} onClick={() => (closePops(), plan.undo())}>
              <Undo2 size={16} strokeWidth={1.75} />
            </button>
            <button className="icon-btn" aria-label="Redo" data-tip={`Redo${plan.redoLabel ? ` ${plan.redoLabel}` : ''}, Ctrl+Y`} disabled={!plan.redoLabel} onClick={() => (closePops(), plan.redo())}>
              <Redo2 size={16} strokeWidth={1.75} />
            </button>
          </div>
          <div className="segmented" role="tablist" aria-label="View">
            {[
              ['day', 'Day'],
              ['week', 'Week'],
            ].map(([v, label]) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => (closePops(), setView(v))}>
                {label}
              </button>
            ))}
          </div>
          <button className="pill" onClick={finish}>
            {todayCol >= 0 ? 'Done planning' : 'Done'}
          </button>
        </header>

        {refused && (
          <p className="pl-refused small amber-c" role="status">
            {refused}
          </p>
        )}

        <div className="pl-heads" style={{ '--n': days.length }}>
          <span className="pl-gmt" />
          {days.map((d) => {
            const date = parseKey(d)
            return (
              <button
                key={d}
                className={`pl-head ${d === today ? 'is-today' : ''} ${d === day ? 'is-picked' : ''}`}
                title={view === 'week' ? 'Open this day' : undefined}
                onContextMenu={(e) => openMenu(e, { kind: 'day', day: d })}
                onClick={() => {
                  closePops()
                  setDay(d)
                  if (view === 'week') setView('day')
                }}
              >
                <span className="pl-head-wd">{date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
                <span className="pl-head-num num">{date.getDate()}</span>
              </button>
            )
          })}
        </div>

        <div className="pl-scroll" ref={scroller} onScroll={() => (detail || quick) && closePops()}>
          <div className="pl-grid" style={{ height: px(DAY_MIN) }}>
            <div className="off-hours pl-off" style={{ top: 0, height: px(startMin) }} />
            <div className="off-hours pl-off" style={{ top: px(endMin), bottom: 0 }} />
            {hours.map((h) => (
              <div key={h} className={`pl-hour ${h === 0 ? 'first' : ''}`} style={{ top: px(h * 60) }}>
                {h > 0 && (todayCol < 0 || Math.abs(h * 60 - nowMin) > 14) && <span className="pl-hour-label num">{String(h).padStart(2, '0')}:00</span>}
              </div>
            ))}
            {hours.map((h) => (
              <div key={`h${h}`} className="pl-half" style={{ top: px(h * 60 + 30) }} />
            ))}

            <div
              ref={lane}
              className="plan-lane"
              style={{ '--n': days.length }}
              onPointerDown={onLaneDown}
              onPointerMove={onLaneMove}
              onPointerUp={onLaneUp}
              onPointerCancel={() => setDragBoth(null)}
              onPointerLeave={() => (pointer.current = null)}
              onContextMenu={onLaneMenu}
              onDragOver={onDragOver}
              onDragLeave={(e) => !lane.current.contains(e.relatedTarget) && setHover(null)}
              onDrop={onDrop}
            >
              {days.map((d, col) => (
                <div key={d} className={`pl-day ${d === today ? 'is-today' : ''}`} style={{ left: `${(col / days.length) * 100}%`, width: `${100 / days.length}%` }}>
                  {laid[col].busy.map((b) => (
                    <BusyEvent
                      key={b.busy.key}
                      item={b.busy}
                      start={b.start}
                      end={b.end}
                      short={px(b.end - b.start) < 44}
                      past={d < today || (d === today && nowMin >= b.end)}
                      className="plan-busy"
                      style={{
                        top: px(b.start) + 1,
                        height: Math.max(px(b.end - b.start) - 3, 14),
                        left: `${(b.col / b.cols) * 100}%`,
                        width: `calc(${100 / b.cols}% - 6px)`,
                      }}
                    />
                  ))}
                  {columns[col].map((b) =>
                    lifted.has(b.task.id) ? null : (
                      <Block
                        key={b.task.id}
                        b={b}
                        start={b.start}
                        end={b.end}
                        nowMin={nowMin}
                        isToday={d === today}
                        asks={filled.has(b.task.id)}
                        picked={picked.has(b.task.id)}
                        cut={cut.has(b.task.id)}
                        onPointerDown={(e) => onBlockDown(e, b, col)}
                        onContextMenu={(e) => onBlockMenu(e, b.task.id)}
                      />
                    ),
                  )}
                  {moving.map((i) => i.col === col && <Block key={`m${i.task.id}`} b={{ task: i.task, col: 0, cols: 1 }} start={i.start} end={i.end} nowMin={nowMin} isToday={d === today} dragging />)}
                  {ghost && ghost.col === col && (
                    <div className="plan-ghost" style={{ top: px(ghost.start) + 1, height: Math.max(px(ghost.end - ghost.start) - 3, 12) }}>
                      <span className="num">
                        {minLabel(ghost.start)} – {minLabel(ghost.end)}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {todayCol >= 0 && (
              <>
                <div className="now-line pl-now" style={{ top: px(nowMin), '--col': todayCol, '--n': days.length }} />
                <span className="now-pill pl-pill" style={{ top: px(nowMin) }}>
                  {hm(now)}
                </span>
              </>
            )}
          </div>
        </div>
      </main>

      {quick && (
        <QuickBlock
          anchor={quick.rect}
          day={days[quick.col]}
          today={today}
          range={quick}
          onSave={(fn) => plan.record('new block', fn)}
          onClose={() => setQuick(null)}
          onMore={(initial) => {
            setQuick(null)
            setDialog({ initial })
          }}
        />
      )}
      {detailTask && (
        <BlockDetail
          task={detailTask}
          tasks={tasks}
          anchor={detail.rect}
          today={today}
          nowMin={nowMin}
          filled={filled.has(detailTask.id)}
          onDelete={() => remove([detailTask.id])}
          onDone={() => mark([detailTask.id], !detailTask.done)}
          onRepeat={(list) => plan.record('repeat', () => repeatTask(detailTask.id, list))}
          onMenu={(rect) => setMenu({ kind: 'block', key: Date.now(), ids: [detailTask.id], rect })}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setDetail(null)
            setDialog({ task: detailTask })
          }}
        />
      )}
      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={tasks} today={today} dayStart={settings.dayStart} timerId={timer?.taskId} gated={settings.sites} splits change={act.inDialog(dialog.task)} onClose={() => setDialog(null)} />}
      {menu && menuRows().length > 0 && (
        <ContextMenu key={menu.key} label={menu.kind === 'block' ? 'Block actions' : 'Day actions'} items={menuRows()} rect={menu.rect} walled={walled} vars={walled ? lookVars(look) : undefined} onPick={onPick} onClose={() => setMenu(null)} />
      )}
      {act.layer}
      {page.layer}
      {panel === 'customize' && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closePanel} onPreview={previewLook} />}
      {panel === 'settings' && <SettingsPanel data={data} onClose={closePanel} />}
    </div>
  )
}

function Block({ b, start, end, nowMin, isToday, asks: timeUp, dragging, picked, cut, onPointerDown, onContextMenu }) {
  const len = end - start
  const short = px(len) < 44 // too short for two lines: title and length on one
  const later = saidLater(b.task)
  const state = b.task.done ? 'is-done' : later ? '' : isToday && nowMin >= end ? 'is-past' : isToday && nowMin >= start ? 'is-now' : ''
  const live = state === 'is-now'
  const asks = timeUp && !b.task.done
  const early = doneEarly(b.task)
  return (
    <div
      className={`evt plan-block ${state} ${short ? 'short' : ''} ${dragging ? 'dragging' : ''} ${asks ? 'is-in' : ''} ${early ? 'is-early' : ''} ${picked ? 'is-picked' : ''} ${cut ? 'is-cut' : ''}`}
      title={`${b.task.title}, ${minLabel(start)}–${minLabel(end)}`}
      style={{
        '--c': colorHex(b.task.color) ?? undefined,
        '--p': live ? `${elapsed(start, end, nowMin) * 100}%` : undefined,
        top: px(start) + 1,
        height: Math.max(px(len) - 3, 14),
        left: dragging ? 0 : `${(b.col / b.cols) * 100}%`,
        width: dragging ? 'calc(100% - 6px)' : `calc(${100 / b.cols}% - 6px)`,
      }}
      onPointerDown={onPointerDown}
      onContextMenu={onContextMenu}
    >
      <div className="evt-title">
        {b.task.done && <Check size={12} strokeWidth={2.25} />}
        {b.task.priority < 3 && !b.task.done && <PriorityIcon level={b.task.priority} size={11} />}
        <span>{b.task.title}</span>
      </div>
      <div className="evt-time">{early ? 'Early' : asks ? 'Done?' : later ? 'Later' : blockLength(start, end, live ? nowMin : undefined)}</div>
      <div className="plan-resize" aria-hidden="true" />
    </div>
  )
}

// A task beside the day, drawn as a block. An untimed one has a tick (`onDone`).
function PlanItem({ task, today, picked, cut, onOpen, onMenu, onDragDone, onDone }) {
  return (
    <div
      className={`evt short plan-item ${task.done ? 'is-done' : ''} ${picked ? 'is-picked' : ''} ${cut ? 'is-cut' : ''}`}
      draggable={!task.done}
      style={{ '--c': colorHex(task.color) ?? undefined }}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, task.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={onDragDone}
      onClick={onOpen}
      onContextMenu={onMenu}
      title={task.done ? 'Click to edit' : 'Drag onto a day, click to edit'}
    >
      {onDone && (
        <button
          className={`evt-check ${task.done ? 'on' : ''}`}
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.done ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
          title={task.done ? 'Not done' : 'Done'}
          onClick={(e) => {
            e.stopPropagation()
            onDone()
          }}
        >
          {task.done && <Check size={10} strokeWidth={3} />}
        </button>
      )}
      <span className="evt-title">
        {task.priority < 3 && !task.done && <PriorityIcon level={task.priority} size={12} />}
        <span>{task.title}</span>
      </span>
      {task.due && !task.done && <span className={`evt-time ${isUrgent(task, today) ? 'amber-c' : ''}`}>{daysLeft(task, today) < 0 ? 'overdue' : `${daysLeft(task, today)}d`}</span>}
      {(task.start || task.estimate) && <span className="evt-time">{estimate(task.estimate || DEFAULT_BLOCK)}</span>}
    </div>
  )
}

// Google Calendar's quick event: name it and go, or open every field.
function QuickBlock({ anchor, day, today, range, onSave, onClose, onMore }) {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState(3)
  const [due, setDue] = useState(null)
  const [color, setColor] = useState(null)
  const [weekdays, setWeekdays] = useState([]) // copied to these days too
  const input = useRef(null)

  useEffect(() => {
    input.current?.focus()
  }, [])

  function fields() {
    const { fields: parsed } = parseQuickAdd(title, today)
    return {
      ...parsed,
      title: parsed.title || title.trim(),
      day,
      start: minLabel(range.start),
      estimate: range.end - range.start,
      priority: parsed.priority ?? priority,
      due: parsed.due ?? due,
      color,
    }
  }

  const until = fields().due // 'due fri' in the title counts too

  async function save() {
    const f = fields()
    if (!f.title) return input.current?.focus()
    await onSave(async () => {
      const task = await addTask(f)
      const days = repeatDays(f.day, f.due, weekdays, today)
      if (days.length) await repeatTask(task.id, days)
    })
    onClose()
  }

  return (
    <Popover anchor={anchor} side="right" onClose={onClose} className="quick-pop" label="New block">
      <div className="quick-head" style={{ '--c': colorHex(color) ?? 'var(--line)' }}>
        <input
          ref={input}
          className="quick-title"
          value={title}
          placeholder="Add a title"
          spellCheck={false}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
      </div>
      <p className="quick-when muted small">
        {dayText(day, today)}, <span className="num">{minLabel(range.start)} – {minLabel(range.end)}</span>, {blockLength(range.start, range.end)}
      </p>
      <div className="quick-rows">
        <div className="quick-row">
          <span className="muted small">Priority</span>
          <div className="segmented prio-seg quick-seg" role="radiogroup" aria-label="Priority">
            {PRIORITIES.map((p) => (
              <button type="button" key={p.level} role="radio" aria-checked={priority === p.level} aria-selected={priority === p.level} onClick={() => setPriority(p.level)}>
                <PriorityIcon level={p.level} size={11} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
        <div className="quick-row">
          <span className="muted small">Deadline</span>
          <DateButton value={due} today={today} min={today} placeholder="None" clearable onChange={setDue} />
        </div>
        {canRepeat({ day, due: until }, today) && (
          <div className="quick-row">
            <span className="muted small" data-tip={REPEAT_TIP}>
              Repeat
            </span>
            <RepeatDays value={weekdays} onChange={setWeekdays} from={day} due={until} today={today} short />
          </div>
        )}
        <div className="quick-row">
          <span className="muted small">Colour</span>
          <ColorSwatches value={color} onChange={setColor} size="sm" />
        </div>
      </div>
      <footer className="quick-foot">
        <button type="button" className="link small" onClick={() => onMore({ ...fields(), repeat: weekdays })}>
          More options
        </button>
        <span className="grow" />
        <button type="button" className="pill" onClick={save}>
          Save
        </button>
      </footer>
    </Popover>
  )
}

// A block's card: what it is, when it's due, and what you can do with it. ⋯ opens the right-click menu.
function BlockDetail({ task, tasks, anchor, today, nowMin, filled, onDelete, onDone, onRepeat, onMenu, onClose, onEdit }) {
  const [weekdays, setWeekdays] = useState(null) // the Repeat row, once opened
  const taken = sessionDays(tasks, task.id)
  const repeatable = canRepeat(task, today)
  const days = weekdays ? repeatDays(task.day, task.due, weekdays, today).filter((d) => !taken.has(d)) : []
  const start = hmToMin(task.start)
  const end = Math.min(start + (task.estimate || DEFAULT_BLOCK), DAY_MIN)
  const act = (fn) => async () => {
    await fn()
    onClose()
  }

  return (
    <Popover anchor={anchor} side="right" onClose={onClose} className="detail-pop" label={task.title}>
      <header className="detail-head" style={{ '--c': colorHex(task.color) ?? 'var(--ash)' }}>
        <span className="detail-title">{task.title}</span>
        <button className="icon-btn" aria-label="Edit" title="Edit" onClick={onEdit}>
          <Pencil size={14} strokeWidth={1.5} />
        </button>
        <button className="icon-btn" aria-label={`Delete ${task.title}`} title="Delete" onClick={act(onDelete)}>
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
        <button className="icon-btn" aria-label="More" title="More" aria-haspopup="menu" onClick={(e) => onMenu(keyRect(e.currentTarget))}>
          <Ellipsis size={14} strokeWidth={1.75} />
        </button>
        <button className="icon-btn" aria-label="Close" onClick={onClose}>
          <X size={14} strokeWidth={1.75} />
        </button>
      </header>
      <p className="detail-when">
        {dayText(task.day, today)}, <span className="num">{minLabel(start)} – {minLabel(end)}</span>, {blockLength(start, end)}
      </p>
      <ul className="detail-props">
        <li>
          <PriorityIcon level={task.priority} size={13} />
          <span>{PRIORITIES.find((p) => p.level === task.priority)?.name ?? 'Normal'} priority</span>
        </li>
        {task.due && (
          <li className={isUrgent(task, today) ? 'amber-c' : ''}>
            <Flag size={13} strokeWidth={1.5} />
            <span>
              Due {dayText(task.due, today)}, {leftText(daysLeft(task, today)).toLowerCase()}
            </span>
          </li>
        )}
        {task.tag && (
          <li>
            <Hash size={13} strokeWidth={1.5} />
            <span>{task.tag}</span>
          </li>
        )}
        {task.notes && (
          <li className="detail-notes">
            <AlignLeft size={13} strokeWidth={1.5} />
            <span>{task.notes}</span>
          </li>
        )}
      </ul>
      <div className="detail-actions">
        {!task.done && task.day === today && (
          <button
            className="chip"
            onClick={act(async () => {
              await send('timer:start', { taskId: task.id })
            })}
          >
            <Play size={12} strokeWidth={1.75} /> Start timer
          </button>
        )}
        {/* Done is for after the time you meant to work: once the block is over, or once the timer has put its time in. */}
        {(canMarkDone(task, today, nowMin) || filled) && (
          <button className="chip" onClick={act(onDone)}>
            {task.done ? <Undo2 size={12} strokeWidth={1.75} /> : <Check size={12} strokeWidth={1.75} />} {task.done ? 'Not done' : 'Done'}
          </button>
        )}
        {repeatable && !weekdays && (
          <button className="chip" data-tip={REPEAT_TIP} onClick={() => setWeekdays([])}>
            <Repeat size={12} strokeWidth={1.75} /> Repeat
          </button>
        )}
      </div>
      {weekdays && (
        <div className="detail-repeat">
          <RepeatDays value={weekdays} onChange={setWeekdays} from={task.day} due={task.due} taken={taken} today={today} short />
          <button className="pill" disabled={!days.length} onClick={act(() => onRepeat(days))}>
            Copy
          </button>
        </div>
      )}
    </Popover>
  )
}
