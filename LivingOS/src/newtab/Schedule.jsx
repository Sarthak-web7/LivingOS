import { CalendarSync, Check } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { hmToMin } from '../shared/dates.js'
import { estimate, hm } from '../shared/format.js'
import { blockLength, canMarkDone, DAY_MIN, DEFAULT_BLOCK, doneEarly, elapsed, layoutDay, minLabel, saidLater, SNAP } from '../shared/plan.js'
import { liveDay } from '../shared/store.js'
import { todayTasks, withTaskDefaults } from '../shared/tasks.js'
import { calendarBuilt, connectCalendar } from '../ui/gcal.js'
import { PriorityIcon } from '../ui/Priority.jsx'
import '../ui/events.css'

const HOUR = 60 // px per hour
const px = (min) => (min * HOUR) / 60
const UNTIMED_SHOWN = 5

// The quarter hour at `clientY` on a day's column (`lane`), in minutes.
export const slotAt = (lane, clientY) => Math.min(Math.max(Math.floor((((clientY - lane.getBoundingClientRect().top) / HOUR) * 60) / SNAP) * SNAP, 0), DAY_MIN - SNAP)

// Today as a calendar under the search: your untimed tasks in a row at the top, Google Calendar's all-day
// events in another, then the hours,
// with your blocks in their colours, busy time from Google Calendar in grey, a thin track of what
// actually happened and the now-line. Click an empty hour to add a task there; click a block to
// edit it; tick it once its time is over, or as soon as the timer has put its time in (the block
// asks in amber). A block done before its time says Early, one you told the overlay you'd do later, Later. At the end, the way to connect Google
// Calendar.
// `filled` holds the ids whose time is in with the timer, `cut` those waiting to be pasted, `held` the empty time
// whose menu is open. `onMenu(e, task)` and `onSlotMenu(e, start)` open the right-click menus.
export function Schedule({ data, now, current, filled, cut, held = null, onAdd, onEdit, onToggle, onMenu, onSlotMenu }) {
  const { settings, tasks, day, timer, today, gcal } = data
  const from = hmToMin(settings.dayStart)
  const to = Math.max(hmToMin(settings.dayEnd), from + 60)
  const nowMin = (now - new Date(now).setHours(0, 0, 0, 0)) / 60000
  const { blocks, busy } = layoutDay(tasks.map(withTaskDefaults), data.busy, today)
  const untimed = todayTasks(tasks, today).filter((t) => !t.start)
  const allDay = data.busy.filter((b) => b.day === today && b.allDay)
  const scroller = useRef(null)
  const lane = useRef(null)
  const [hover, setHover] = useState(null)

  // Open with now a little below the top, or at the start of your day.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const target = nowMin >= from && nowMin < to ? nowMin - 90 : from - 30
    el.scrollTop = Math.max(px(target), 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { segs } = liveDay(day, timer, now)
  const actual = segs.filter(([a, b, k]) => k !== 'n' && b > a)

  const ghost = held ?? hover
  const hours = Array.from({ length: 24 }, (_, h) => h)

  return (
    <section className="sched" aria-label="Today's schedule">
      <StatusLine blocks={blocks} busy={busy} current={current} nowMin={nowMin} from={from} to={to} />
      {untimed.length > 0 && <Untimed tasks={untimed} filled={filled} cut={cut} onToggle={onToggle} onEdit={onEdit} onMenu={onMenu} />}
      {allDay.length > 0 && <AllDay items={allDay} />}

      <div className="sched-scroll" ref={scroller}>
        <div className="sched-grid" style={{ height: px(DAY_MIN) }}>
          <div className="off-hours" style={{ top: 0, height: px(from) }} />
          <div className="off-hours" style={{ top: px(to), bottom: 0 }} />
          {hours.map((h) => (
            <div key={h} className={`sched-hour ${h === 0 ? 'first' : ''}`} style={{ top: px(h * 60) }}>
              {h > 0 && Math.abs(h * 60 - nowMin) > 20 && <span className="sched-hour-label num">{String(h).padStart(2, '0')}:00</span>}
            </div>
          ))}

          <div className="sched-actual" aria-label="What actually happened today">
            {actual.map(([a, b, k], i) => (
              <span key={i} className={k === 'f' || k === 'm' ? 'sched-f' : 'sched-d'} style={{ top: px(a / 60), height: Math.max(px((b - a) / 60), 2) }} />
            ))}
          </div>

          <div
            ref={lane}
            className="sched-lane"
            onClick={(e) => {
              if (e.target !== lane.current) return
              onAdd(slotAt(lane.current, e.clientY))
            }}
            onContextMenu={(e) => e.target === lane.current && onSlotMenu(e, slotAt(lane.current, e.clientY))}
            onMouseMove={(e) => {
              const start = e.target === lane.current ? slotAt(lane.current, e.clientY) : null
              if (start !== hover) setHover(start)
            }}
            onMouseLeave={() => setHover(null)}
          >
            {busy.map((b) => {
              const short = px(b.end - b.start) < 44
              return (
                <div
                  key={b.busy.key}
                  className={`evt-slot ${short ? 'short' : ''}`}
                  style={{
                    top: px(b.start) + 1,
                    height: Math.max(px(b.end - b.start) - 3, 20),
                    left: `${(b.col / b.cols) * 100}%`,
                    width: `calc(${100 / b.cols}% - ${b.cols > 1 ? 4 : 0}px)`,
                  }}
                >
                  <BusyEvent item={b.busy} start={b.start} end={b.end} short={short} past={nowMin >= b.end} />
                </div>
              )
            })}
            {blocks.map((b) => {
              const len = b.end - b.start
              const short = px(len) < 44 // too short for two lines: title and length on one
              const done = b.task.done
              const later = saidLater(b.task) && timer?.taskId !== b.task.id
              const state = done ? 'is-done' : later ? '' : nowMin >= b.end ? 'is-past' : nowMin >= b.start ? 'is-now' : ''
              const live = state === 'is-now'
              const asks = !done && filled.has(b.task.id)
              const early = doneEarly(b.task)
              // Done is for after the time you meant to work: the tick shows once the block is over, or once
              // the timer has put its time in. A task that marked itself done from its sites before then
              // shows its tick without the press.
              const tick = canMarkDone(b.task, today, nowMin) || filled.has(b.task.id) ? 'press' : done ? 'shown' : null
              // On the slot for the tick, and on the block, whose own default would hide the slot's.
              const c = colorHex(b.task.color) ?? undefined
              return (
                <div
                  key={b.task.id}
                  data-task={b.task.id}
                  className={`evt-slot ${short ? 'short' : ''} ${tick ? '' : 'no-tick'} ${asks ? 'is-in' : ''}`}
                  onContextMenu={(e) => onMenu(e, b.task)}
                  style={{
                    '--c': c,
                    top: px(b.start) + 1,
                    height: Math.max(px(len) - 3, 20),
                    left: `${(b.col / b.cols) * 100}%`,
                    width: `calc(${100 / b.cols}% - ${b.cols > 1 ? 4 : 0}px)`,
                  }}
                >
                  <button
                    className={`evt ${state} ${short ? 'short' : ''} ${asks ? 'is-in' : ''} ${early ? 'is-early' : ''} ${cut.has(b.task.id) ? 'is-cut' : ''}`}
                    style={{ '--c': c, '--p': live ? `${elapsed(b.start, b.end, nowMin) * 100}%` : undefined }}
                    title={`${b.task.title} · ${minLabel(b.start)}–${minLabel(b.end)}`}
                    onClick={() => onEdit(b.task)}
                  >
                    <span className="evt-title">
                      {b.task.priority < 3 && !done && <PriorityIcon level={b.task.priority} size={11} />}
                      <span>{b.task.title}</span>
                    </span>
                    <span className="evt-time">{early ? 'Early' : asks ? 'Done?' : later ? 'Later' : blockLength(b.start, b.end, live ? nowMin : undefined)}</span>
                  </button>
                  {tick === 'press' && <Tick done={done} title={b.task.title} className="evt-check" onClick={() => onToggle(b.task)} />}
                  {tick === 'shown' && (
                    <span className="evt-check on" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </div>
              )
            })}
            {ghost !== null && (
              <div className="sched-ghost" style={{ top: px(ghost) + 1, height: px(Math.min(DEFAULT_BLOCK, DAY_MIN - ghost)) - 3 }}>
                <span className="num">+ {minLabel(ghost)}</span>
              </div>
            )}
          </div>

          <div className="now-line sched-now" style={{ top: px(nowMin) }} />
          <span className="now-pill sched-pill" style={{ top: px(nowMin) }}>
            {hm(now)}
          </span>
        </div>
      </div>
      <CalendarLink gcal={gcal} />
    </section>
  )
}

// Busy time from Google Calendar: someone else's event, or one from another calendar. It opens in Google.
// Like your blocks it shows its length; the times are in the tooltip.
export function BusyEvent({ item, start, end, short, past, className = '', style }) {
  const time = `${minLabel(start)} – ${minLabel(end)}`
  return (
    <a
      className={`evt busy ${short ? 'short' : ''} ${past ? 'is-past' : ''} ${className}`}
      style={style}
      href={item.link ?? undefined}
      target="_blank"
      rel="noreferrer"
      title={`${item.title}, ${time}, Google Calendar`}
      draggable={false}
    >
      <span className="evt-title">
        <span>{item.title}</span>
      </span>
      <span className="evt-time">{blockLength(start, end)}</span>
    </a>
  )
}

// The end of the schedule: connect Google Calendar, or sign in again when Google let go.
// Once it's connected and working, or in a build without a Google client, nothing shows here.
function CalendarLink({ gcal }) {
  const [problem, setProblem] = useState(null)
  if (!calendarBuilt() || (gcal.connected && gcal.error !== 'signin')) return null

  async function connect() {
    setProblem(null)
    const { reason } = await connectCalendar()
    if (reason) setProblem(reason)
  }

  return (
    <div className="sched-gcal">
      <button className="sched-gcal-btn" onClick={connect}>
        <CalendarSync size={14} strokeWidth={1.75} />
        {gcal.connected ? 'Google Calendar signed out · Reconnect' : 'Connect Google Calendar'}
      </button>
      {problem && <span className="sched-gcal-note small">{problem}</span>}
    </div>
  )
}

function Tick({ done, title, className, onClick }) {
  return (
    <button
      className={`${className} ${done ? 'on' : ''}`}
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Mark ${title} not done` : `Mark ${title} done`}
      title={done ? 'Not done' : 'Done'}
      onClick={onClick}
    >
      {done && <Check size={10} strokeWidth={3} />}
    </button>
  )
}

// Today's tasks with no time, drawn as blocks: tick one whenever it's done, click it to edit. The ones done
// today come last, and past the first few they fold into '+N'. `filled` is as on the hours below.
function Untimed({ tasks, filled, cut, onToggle, onEdit, onMenu }) {
  const [all, setAll] = useState(false)
  const shown = all ? tasks : tasks.slice(0, UNTIMED_SHOWN)
  return (
    <div className="anytime">
      <span className="anytime-gutter">Untimed</span>
      <ul className="anytime-list">
        {shown.map((t) => {
          const asks = !t.done && filled.has(t.id)
          const c = colorHex(t.color) ?? undefined
          return (
            <li key={t.id} data-task={t.id} className={`evt-slot short any-task ${asks ? 'is-in' : ''}`} style={{ '--c': c }} onContextMenu={(e) => onMenu(e, t)}>
              <button className={`evt short ${t.done ? 'is-done' : ''} ${asks ? 'is-in' : ''} ${cut.has(t.id) ? 'is-cut' : ''}`} style={{ '--c': c }} title={t.title} onClick={() => onEdit(t)}>
                <span className="evt-title">
                  {t.priority < 3 && !t.done && <PriorityIcon level={t.priority} size={11} />}
                  <span>{t.title}</span>
                </span>
                {(asks || t.estimate) && <span className="evt-time">{asks ? 'Done?' : estimate(t.estimate)}</span>}
              </button>
              <Tick done={t.done} title={t.title} className="evt-check" onClick={() => onToggle(t)} />
            </li>
          )
        })}
        {tasks.length > UNTIMED_SHOWN && (
          <li>
            <button className="any-more num" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? 'Less' : `+${tasks.length - UNTIMED_SHOWN}`}
            </button>
          </li>
        )}
      </ul>
    </div>
  )
}

// Google Calendar's all-day events for today, like a calendar's all-day row. Each opens in Google.
function AllDay({ items }) {
  return (
    <div className="anytime">
      <span className="anytime-gutter">All day</span>
      <ul className="anytime-list">
        {items.map((b) => (
          <li key={b.key} className="any busy">
            <a className="any-title" href={b.link ?? undefined} target="_blank" rel="noreferrer" title={`${b.title}, Google Calendar`}>
              <span>{b.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

// 'Now · Physics revision · 22 min left' or 'Next · CS50 at 16:00'. Your blocks come first;
// busy time from Google Calendar counts when none of yours is on.
function StatusLine({ blocks, busy, current, nowMin, from, to }) {
  const items = [
    ...blocks.filter((b) => !b.task.done && !saidLater(b.task)).map((b) => ({ title: b.task.title, start: b.start, end: b.end, mine: true })),
    ...busy.map((b) => ({ title: b.busy.title, start: b.start, end: b.end, mine: false })),
  ]
  const live = items.filter((i) => i.start <= nowMin && nowMin < i.end).sort((a, b) => b.mine - a.mine)[0]
  const next = items.filter((i) => i.start > nowMin).sort((a, b) => a.start - b.start || b.mine - a.mine)[0]
  let tag = 'Free'
  let title = null
  let note = blocks.length ? null : 'Click an hour to plan it'

  if (nowMin < from) {
    tag = 'Before your day'
    note = `starts ${minLabel(from)}`
  } else if (nowMin >= to) {
    tag = "Day's over"
    note = null
  } else if (live) {
    tag = 'Now'
    title = live.title
    note = `${Math.max(1, Math.ceil(live.end - nowMin))} min left`
  } else if (next) {
    tag = 'Next'
    title = next.title
    note = minLabel(next.start)
  } else if (current) {
    tag = 'Up'
    title = current.title
    note = null
  }

  return (
    <p className="sched-status">
      <span className={`sched-tag ${tag === 'Now' ? 'focus-c' : ''}`}>{tag}</span>
      {title && <span className="sched-title">{title}</span>}
      {note && <span className="muted num">{note}</span>}
    </p>
  )
}
