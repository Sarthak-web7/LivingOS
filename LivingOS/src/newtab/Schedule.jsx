import { CalendarSync, Check } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { hmToMin } from '../shared/dates.js'
import { hm } from '../shared/format.js'
import { blockLength, canMarkDone, DAY_MIN, DEFAULT_BLOCK, elapsed, layoutDay, minLabel, SNAP } from '../shared/plan.js'
import { liveDay, send } from '../shared/store.js'
import { setDone, todayTasks, withTaskDefaults } from '../shared/tasks.js'
import { connectCalendar } from '../ui/gcal.js'
import { PriorityIcon } from '../ui/Priority.jsx'
import '../ui/events.css'

const HOUR = 60 // px per hour
const px = (min) => (min * HOUR) / 60
const ANYTIME_SHOWN = 5

// Today as a calendar under the search: tasks without a time in a row at the top, then the hours,
// with your blocks in their colours, busy time from Google Calendar in grey, a thin track of what
// actually happened and the now-line. Click an empty hour to add a task there; click a block to
// edit it; tick it once its time is over. At the end, the way to connect Google Calendar.
export function Schedule({ data, now, current, onAdd, onEdit }) {
  const { settings, tasks, day, timer, today, gcal } = data
  const from = hmToMin(settings.dayStart)
  const to = Math.max(hmToMin(settings.dayEnd), from + 60)
  const nowMin = (now - new Date(now).setHours(0, 0, 0, 0)) / 60000
  const { blocks, busy } = layoutDay(tasks.map(withTaskDefaults), data.busy, today)
  const anytime = todayTasks(tasks, today).filter((t) => !t.start)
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

  async function toggle(task) {
    if (!task.done && timer?.taskId === task.id) await send('timer:stop')
    await setDone(task.id, !task.done)
  }

  const segs = liveDay(day, timer, now).segs
  const actual = segs.filter(([a, b, k]) => k !== 'n' && b > a)

  const minuteAt = (clientY) => Math.floor(((clientY - lane.current.getBoundingClientRect().top) / HOUR) * 60)
  const slotAt = (clientY) => Math.min(Math.max(Math.floor(minuteAt(clientY) / SNAP) * SNAP, 0), DAY_MIN - SNAP)
  const hours = Array.from({ length: 24 }, (_, h) => h)

  return (
    <section className="sched" aria-label="Today's schedule">
      <StatusLine blocks={blocks} busy={busy} current={current} nowMin={nowMin} from={from} to={to} />
      {(anytime.length > 0 || allDay.length > 0) && <Anytime tasks={anytime} busy={allDay} onToggle={toggle} onEdit={onEdit} />}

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
              const start = slotAt(e.clientY)
              onAdd({ day: today, start: minLabel(start), estimate: Math.min(DEFAULT_BLOCK, DAY_MIN - start) })
            }}
            onMouseMove={(e) => {
              const start = e.target === lane.current ? slotAt(e.clientY) : null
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
              const state = done ? 'is-done' : nowMin >= b.end ? 'is-past' : nowMin >= b.start ? 'is-now' : ''
              const live = state === 'is-now'
              // Done is for after the time you meant to work: the tick shows once the block is over. A task
              // that marked itself done before then shows its tick without the press.
              const tick = canMarkDone(b.task, today, nowMin) ? 'press' : done ? 'shown' : null
              // On the slot for the tick, and on the block, whose own default would hide the slot's.
              const c = colorHex(b.task.color) ?? undefined
              return (
                <div
                  key={b.task.id}
                  className={`evt-slot ${short ? 'short' : ''} ${tick ? '' : 'no-tick'}`}
                  style={{
                    '--c': c,
                    top: px(b.start) + 1,
                    height: Math.max(px(len) - 3, 20),
                    left: `${(b.col / b.cols) * 100}%`,
                    width: `calc(${100 / b.cols}% - ${b.cols > 1 ? 4 : 0}px)`,
                  }}
                >
                  <button
                    className={`evt ${state} ${short ? 'short' : ''}`}
                    style={{ '--c': c, '--p': live ? `${elapsed(b.start, b.end, nowMin) * 100}%` : undefined }}
                    title={`${b.task.title} · ${minLabel(b.start)}–${minLabel(b.end)}`}
                    onClick={() => onEdit(b.task)}
                  >
                    <span className="evt-title">
                      {b.task.priority < 3 && !done && <PriorityIcon level={b.task.priority} size={11} />}
                      <span>{b.task.title}</span>
                    </span>
                    <span className="evt-time">{blockLength(b.start, b.end, live ? nowMin : undefined)}</span>
                  </button>
                  {tick === 'press' && <Tick done={done} title={b.task.title} className="evt-check" onClick={() => toggle(b.task)} />}
                  {tick === 'shown' && (
                    <span className="evt-check on" aria-hidden="true">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </div>
              )
            })}
            {hover !== null && (
              <div className="sched-ghost" style={{ top: px(hover) + 1, height: px(Math.min(DEFAULT_BLOCK, DAY_MIN - hover)) - 3 }}>
                <span className="num">+ {minLabel(hover)}</span>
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
// Once it's connected and working, nothing shows here.
function CalendarLink({ gcal }) {
  const [problem, setProblem] = useState(null)
  if (gcal.connected && gcal.error !== 'signin') return null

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

// Tasks for today without a time, like a calendar's all-day row. Open ones show; the done ones
// and any past the first few fold into a '+N' chip.
function Anytime({ tasks, busy, onToggle, onEdit }) {
  const [all, setAll] = useState(false)
  const open = tasks.filter((t) => !t.done)
  const done = tasks.filter((t) => t.done)
  const list = [...open, ...done]
  const shown = all ? list : open.slice(0, ANYTIME_SHOWN)
  const hidden = list.length - shown.length
  const hiddenOpen = open.length - Math.min(open.length, ANYTIME_SHOWN)

  return (
    <div className="anytime">
      <span className="anytime-gutter">Any time</span>
      <ul className="anytime-list">
        {busy.map((b) => (
          <li key={b.key} className="any busy">
            <a className="any-title" href={b.link ?? undefined} target="_blank" rel="noreferrer" title={`${b.title} · Google Calendar`}>
              <span>{b.title}</span>
            </a>
          </li>
        ))}
        {shown.map((t) => {
          const hex = colorHex(t.color)
          return (
            <li key={t.id} className={`any ${t.done ? 'done' : ''} ${hex ? 'has-color' : ''}`} style={hex ? { '--c': hex } : undefined}>
              <Tick done={t.done} title={t.title} className="any-check" onClick={() => onToggle(t)} />
              <button className="any-title" onClick={() => onEdit(t)} title={t.title}>
                {t.priority < 3 && !t.done && <PriorityIcon level={t.priority} size={11} />}
                <span>{t.title}</span>
              </button>
            </li>
          )
        })}
        {list.length > Math.min(open.length, ANYTIME_SHOWN) && (
          <li>
            <button
              className="any-more"
              onClick={() => setAll(!all)}
              title={all ? undefined : [hiddenOpen && `${hiddenOpen} more`, done.length && `${done.length} done`].filter(Boolean).join(', ')}
            >
              {all ? 'Less' : `+${hidden}`}
            </button>
          </li>
        )}
      </ul>
    </div>
  )
}

// 'Now · Physics revision · 22 min left' or 'Next · CS50 at 16:00'. Your blocks come first;
// busy time from Google Calendar counts when none of yours is on.
function StatusLine({ blocks, busy, current, nowMin, from, to }) {
  const items = [
    ...blocks.filter((b) => !b.task.done).map((b) => ({ title: b.task.title, start: b.start, end: b.end, mine: true })),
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
