import { AlignLeft, ArrowLeft, Check, ChevronLeft, ChevronRight, Flag, Hash, Pencil, Play, Plus, Repeat, Trash2, Undo2, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { addDays, hmToMin, longDate, parseKey, weekOf } from '../shared/dates.js'
import { duration, estimate, hm } from '../shared/format.js'
import { lockText } from '../shared/lock.js'
import { blockLength, canMarkDone, columnAt, DAY_MIN, DEFAULT_BLOCK, doneEarly, elapsed, filledByYou, layoutDay, minLabel, saidLater, SNAP, snap } from '../shared/plan.js'
import { saveRitual } from '../shared/ritual.js'
import { liveDay, send } from '../shared/store.js'
import { daysLeft, isUrgent, leftText } from '../shared/tally.js'
import { addTask, parseQuickAdd, patchTask, removeTask, repeatDays, setDone, todayTasks, toPlace, untimedTasks, updateTasks, withRepeats } from '../shared/tasks.js'
import { ColorSwatches } from '../ui/ColorSwatches.jsx'
import { Calendar, DateButton, dayText } from '../ui/DatePicker.jsx'
import { go, useNow } from '../ui/hooks.js'
import { Popover } from '../ui/Popover.jsx'
import { PRIORITIES, PriorityIcon } from '../ui/Priority.jsx'
import { BookmarksBar } from './BookmarksBar.jsx'
import { CustomizePanel } from './Customize.jsx'
import { BusyEvent } from './Schedule.jsx'
import { SettingsPanel } from './Settings.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { TopNav } from './TopNav.jsx'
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
const noop = () => {}

// Plan your days the way you'd fill a calendar: drag on the grid to make a block, drag a task in
// from the side, drag a block to move it (to another day, in the week), pull its bottom edge to
// make it longer. One day at a time, or the whole week. Busy time from Google Calendar sits in
// grey beside your blocks. It sits on the new tab's photo and glass, under the same bookmarks bar
// and top bar, and Customize and Settings open over it as they do over the new tab.
export function Planner({ data }) {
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
  const [day, setDay] = useState(today)
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_KEY) === 'day' ? 'day' : 'week'))
  const [dialog, setDialog] = useState(null) // TaskDialog: { task } or { initial }
  const [quick, setQuick] = useState(null) // a new block waiting for a title: { col, start, end, rect }
  const [detail, setDetail] = useState(null) // { id, rect }
  const [drag, setDrag] = useState(null)
  const [hover, setHover] = useState(null) // a task dragged in from the side: { col, start, end }
  const [refused, setRefused] = useState('') // why a running locked block didn't move, for 3 s
  const refusedTimer = useRef(0)
  const dragRef = useRef(null)
  const lane = useRef(null)
  const scroller = useRef(null)

  const days = view === 'week' ? weekOf(day) : [day]
  const todayCol = days.indexOf(today)
  const nowMin = (now - new Date(now).setHours(0, 0, 0, 0)) / 60000
  const startMin = hmToMin(settings.dayStart)
  const endMin = Math.max(hmToMin(settings.dayEnd), startMin + 60)
  const laid = days.map((d) => layoutDay(tasks, busy, d))
  const columns = laid.map((l) => l.blocks)
  const plannedMin = columns.flat().reduce((s, b) => s + b.end - b.start, 0)
  const marks = new Set(tasks.filter((t) => t.start && t.day).map((t) => t.day))
  // Time's in with the timer: an open one asks "Done?" in amber, and its Done works both ways at once.
  const sofar = liveDay(data.day, timer, now)
  const filled = new Set(tasks.filter((t) => filledByYou(t, sofar)).map((t) => t.id))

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

  // Open on the start of the day, or a little before now.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const target = todayCol >= 0 && nowMin > startMin + 120 ? nowMin - 120 : startMin - 30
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
    setDragBoth({ kind: 'create', col, anchor, start: anchor, end: anchor + SNAP, moved: false })
  }

  function onBlockDown(e, b, col) {
    if (e.button !== 0) return
    e.stopPropagation()
    lane.current.setPointerCapture(e.pointerId)
    const resize = e.target.closest('.plan-resize')
    setQuick(null)
    setDragBoth({
      kind: resize ? 'resize' : 'move',
      id: b.task.id,
      task: b.task,
      el: e.currentTarget,
      col,
      offset: minuteAt(e.clientY) - b.start,
      start: b.start,
      end: b.end,
      moved: false,
    })
  }

  function onLaneMove(e) {
    const d = dragRef.current
    if (!d) return
    const min = minuteAt(e.clientY)
    if (d.kind === 'create') {
      const at = Math.min(Math.max(Math.floor(min / SNAP) * SNAP, 0), DAY_MIN - SNAP)
      const start = Math.min(d.anchor, at)
      const end = Math.max(d.anchor, at) + SNAP
      if (start !== d.start || end !== d.end) setDragBoth({ ...d, start, end, moved: true })
    } else if (d.kind === 'move') {
      const len = d.end - d.start
      const start = Math.min(Math.max(snap(min - d.offset), 0), DAY_MIN - len)
      const col = colAt(e.clientX)
      if (start !== d.start || col !== d.col) setDragBoth({ ...d, start, end: start + len, col, moved: true })
    } else if (d.kind === 'resize') {
      const end = Math.min(Math.max(snap(min), d.start + SNAP), DAY_MIN)
      if (end !== d.end) setDragBoth({ ...d, end, moved: true })
    }
  }

  // A change a running locked block refused: the block stays where it was, and the bar says why.
  function check(result) {
    if (result?.ok !== false) return
    clearTimeout(refusedTimer.current)
    setRefused(lockText(result))
    refusedTimer.current = setTimeout(() => setRefused(''), 3000)
  }

  async function onLaneUp() {
    const d = dragRef.current
    if (!d) return
    setDragBoth(null)
    if (d.kind === 'create') {
      const end = d.moved ? d.end : Math.min(d.start + DEFAULT_BLOCK, DAY_MIN)
      setQuick({ col: d.col, start: d.start, end, rect: slotRect(d.col, d.start, end) })
    } else if (!d.moved) {
      setDetail({ id: d.id, rect: beside(d.el.getBoundingClientRect()) })
    } else if (d.kind === 'move') {
      check(await patchTask(d.id, { start: minLabel(d.start), day: days[d.col] }))
    } else {
      check(await patchTask(d.id, { estimate: d.end - d.start }))
    }
  }

  // ----- Drag a task in from the side -----
  function onDragOver(e) {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
    e.preventDefault()
    const col = colAt(e.clientX)
    const start = slotAt(e.clientY)
    if (hover?.start !== start || hover?.col !== col) setHover({ col, start, end: Math.min(start + DEFAULT_BLOCK, DAY_MIN) })
  }

  async function onDrop(e) {
    const id = e.dataTransfer.getData(DRAG_TYPE)
    setHover(null)
    if (!id) return
    e.preventDefault()
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    const col = colAt(e.clientX)
    const start = slotAt(e.clientY)
    const len = Math.min(task.estimate || DEFAULT_BLOCK, DAY_MIN - start)
    check(await patchTask(id, { day: days[col], start: minLabel(start), estimate: len }))
  }

  async function finish() {
    if (todayCol >= 0) await saveRitual({ planned: today })
    go('/')
  }

  const ghost = drag?.kind === 'create' ? drag : (quick ?? hover)
  const moving = drag && drag.kind !== 'create' && drag.moved ? drag : null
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

  // `ntp` shares the new tab's glass, photo text and bookmarks styles (wallpaper.css, bookmarks.css).
  return (
    <div className={`planner ntp view-${view}${walled ? ' walled' : ''}${walled && look.bend ? ' bend' : ''}${ntp.bookmarks ? ' with-bar' : ''}`}>
      {walled && <GlassDefs />}
      {ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={noop} />}
      <header className="top">
        <a className="link page-back" href="#/">
          <ArrowLeft size={14} strokeWidth={1.5} /> Home
        </a>
        <TopNav current="plan" data={data} onCustomize={() => openPanel('customize')} onSettings={() => openPanel('settings')} />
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
        />

        <section className="pl-section" aria-label="Tasks to place">
          <div className="pl-section-head">
            <span className="label">To place</span>
            <span className="num muted small">{unplaced.length}</span>
            <span className="grow" />
            <span className="muted small">{dayText(day, today)}</span>
          </div>
          <div className="pl-list">
            {sortList(unplaced).map((t) => (
              <PlanItem key={t.id} task={t} today={today} onOpen={() => setDialog({ task: t })} onDragDone={() => setHover(null)} />
            ))}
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
              {untimed.map((t) => (
                <PlanItem
                  key={t.id}
                  task={t}
                  today={today}
                  onOpen={() => setDialog({ task: t })}
                  onDragDone={() => setHover(null)}
                  onDone={async () => {
                    if (!t.done && timer?.taskId === t.id) await send('timer:stop')
                    await setDone(t.id, !t.done)
                  }}
                />
              ))}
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
              {sortList(later).map((t) => (
                <PlanItem key={t.id} task={t} today={today} onOpen={() => setDialog({ task: t })} onDragDone={() => setHover(null)} />
              ))}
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
          <span className="muted small pl-sum">
            <span className="num">{duration(plannedMin * 60)}</span> planned
          </span>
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
                    moving?.id === b.task.id ? null : (
                      <Block key={b.task.id} b={b} start={b.start} end={b.end} nowMin={nowMin} isToday={d === today} asks={filled.has(b.task.id)} onPointerDown={(e) => onBlockDown(e, b, col)} />
                    ),
                  )}
                  {moving && moving.col === col && (
                    <Block b={{ task: moving.task, col: 0, cols: 1 }} start={moving.start} end={moving.end} nowMin={nowMin} isToday={d === today} dragging />
                  )}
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
          anchor={detail.rect}
          today={today}
          nowMin={nowMin}
          filled={filled.has(detailTask.id)}
          timerId={timer?.taskId}
          onRefused={check}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setDetail(null)
            setDialog({ task: detailTask })
          }}
        />
      )}
      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={tasks} today={today} dayStart={settings.dayStart} timerId={timer?.taskId} gated={settings.sites} onClose={() => setDialog(null)} />}
      {panel === 'customize' && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closePanel} onPreview={previewLook} />}
      {panel === 'settings' && <SettingsPanel data={data} onClose={closePanel} />}
    </div>
  )
}

function Block({ b, start, end, nowMin, isToday, asks: timeUp, dragging, onPointerDown }) {
  const len = end - start
  const short = px(len) < 44 // too short for two lines: title and length on one
  const later = saidLater(b.task)
  const state = b.task.done ? 'is-done' : later ? '' : isToday && nowMin >= end ? 'is-past' : isToday && nowMin >= start ? 'is-now' : ''
  const live = state === 'is-now'
  const asks = timeUp && !b.task.done
  const early = doneEarly(b.task)
  return (
    <div
      className={`evt plan-block ${state} ${short ? 'short' : ''} ${dragging ? 'dragging' : ''} ${asks ? 'is-in' : ''} ${early ? 'is-early' : ''}`}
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
function PlanItem({ task, today, onOpen, onDragDone, onDone }) {
  return (
    <div
      className={`evt short plan-item ${task.done ? 'is-done' : ''}`}
      draggable={!task.done}
      style={{ '--c': colorHex(task.color) ?? undefined }}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, task.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={onDragDone}
      onClick={onOpen}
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
function QuickBlock({ anchor, day, today, range, onClose, onMore }) {
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState(3)
  const [due, setDue] = useState(null)
  const [color, setColor] = useState(null)
  const [weekdays, setWeekdays] = useState([]) // repeat on these days up to the deadline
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

  async function save() {
    const f = fields()
    if (!f.title) return input.current?.focus()
    const task = await addTask(f)
    const days = repeatDays(f.day, f.due, weekdays)
    if (days.length) await updateTasks((list) => withRepeats(list, task.id, days))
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
        {due && due > day && (
          <div className="quick-row">
            <span className="muted small">Repeat</span>
            <RepeatDays value={weekdays} onChange={setWeekdays} from={day} due={due} />
          </div>
        )}
        <div className="quick-row">
          <span className="muted small">Colour</span>
          <ColorSwatches value={color} onChange={setColor} size="sm" />
        </div>
      </div>
      <footer className="quick-foot">
        <button type="button" className="link small" onClick={() => onMore(fields())}>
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

// A block's card: what it is, when it's due, and what you can do with it.
function BlockDetail({ task, anchor, today, nowMin, filled, timerId, onRefused, onClose, onEdit }) {
  const [weekdays, setWeekdays] = useState(null) // the Repeat row, once opened
  const repeatable = !task.done && task.due && task.day && task.due > task.day
  const days = weekdays ? repeatDays(task.day, task.due, weekdays) : []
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
        <button
          className="icon-btn"
          aria-label={`Delete ${task.title}`}
          title="Delete"
          onClick={act(async () => {
            const r = await removeTask(task.id)
            if (r?.ok === false) return onRefused(r)
            if (timerId === task.id) await send('timer:stop')
          })}
        >
          <Trash2 size={14} strokeWidth={1.5} />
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
          <button
            className="chip"
            onClick={act(async () => {
              if (!task.done && timerId === task.id) await send('timer:stop')
              await setDone(task.id, !task.done)
            })}
          >
            {task.done ? <Undo2 size={12} strokeWidth={1.75} /> : <Check size={12} strokeWidth={1.75} />} {task.done ? 'Not done' : 'Done'}
          </button>
        )}
        {repeatable && !weekdays && (
          <button className="chip" onClick={() => setWeekdays([])}>
            <Repeat size={12} strokeWidth={1.75} /> Repeat
          </button>
        )}
      </div>
      {weekdays && (
        <div className="detail-repeat">
          <RepeatDays value={weekdays} onChange={setWeekdays} from={task.day} due={task.due} />
          <button className="pill" disabled={!days.length} onClick={act(() => updateTasks((list) => withRepeats(list, task.id, days)))}>
            Copy
          </button>
        </div>
      )}
    </Popover>
  )
}

const WEEK = [
  [1, 'M', 'Mondays'],
  [2, 'T', 'Tuesdays'],
  [3, 'W', 'Wednesdays'],
  [4, 'T', 'Thursdays'],
  [5, 'F', 'Fridays'],
  [6, 'S', 'Saturdays'],
  [0, 'S', 'Sundays'],
]
const EVERY_DAY = WEEK.map(([d]) => d)

// Which days a block repeats on, up to its deadline: each weekday, or every day at once. The count
// is how many sessions that adds.
function RepeatDays({ value, onChange, from, due }) {
  const all = value.length === EVERY_DAY.length
  const added = repeatDays(from, due, value).length
  const flip = (d) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])
  return (
    <div className="repeat" role="group" aria-label={`Repeat until ${due}`}>
      <button type="button" className="repeat-all" aria-pressed={all} onClick={() => onChange(all ? [] : EVERY_DAY)}>
        Every day
      </button>
      <span className="repeat-week">
        {WEEK.map(([d, letter, name]) => (
          <button type="button" key={d} className="repeat-day" aria-pressed={value.includes(d)} aria-label={name} title={name} onClick={() => flip(d)}>
            {letter}
          </button>
        ))}
        {added > 0 && <span className="num muted small repeat-n">+{added}</span>}
      </span>
    </div>
  )
}
