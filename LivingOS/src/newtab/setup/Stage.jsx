// The browser window beside setup's questions. It shows what an answer changes, with the app's own parts:
// the new tab is the real greeting, stats, schedule and deadlines; the gate's lines and the overlay's
// numbers come from the functions the real ones use. Nothing in it can be clicked.
import { ArrowLeft, ArrowRight, Pin, Puzzle, RotateCw, Search as SearchIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { hmToMin, longDate, parseKey } from '../../shared/dates.js'
import { duration } from '../../shared/format.js'
import { cardLines } from '../../shared/gateFlow.js'
import { goalText } from '../../shared/goal.js'
import { fillGreeting, greetingPool } from '../../shared/greeting.js'
import { minuteOf } from '../../shared/ritual.js'
import { dayMoments } from '../../shared/setup.js'
import { emptyDay } from '../../shared/store.js'
import { nowAndNext, withTaskDefaults } from '../../shared/tasks.js'
import { siteDomain } from '../../shared/tasksites.js'
import { Favicon } from '../../ui/Favicon.jsx'
import { Ring } from '../../ui/Ring.jsx'
import { DayStats } from '../DayStats.jsx'
import { DeadlineList, TopPriority } from '../Deadlines.jsx'
import { Schedule } from '../Schedule.jsx'
import { Overlay, OverlayCard, sampleOverlays, sampleTask } from './Overlay.jsx'
import { usePinned } from './usePinned.js'

// What the window shows on each step.
const VIEW = { name: 'tab', look: 'tab', goal: 'gate', sites: 'page', limit: 'page', past: 'gate', day: 'day', today: 'tab', reach: 'work', ready: 'tab' }
const TAB_WIDTH = 1080 // the new tab is laid out this wide, then scaled down to the window
const noop = () => {}

export function Stage({ step, data, s, now, day, walled }) {
  const view = VIEW[step]
  const site = (step === 'sites' ? s.sites.at(-1) : s.sites[0]) ?? 'youtube.com' // the one just picked, then the first
  const planned = data.tasks.map(withTaskDefaults).filter((t) => !t.done && t.day === day)
  const work = sampleTask(planned)
  const url = { tab: 'New Tab', day: 'New Tab', page: site, gate: site, work: siteDomain(work.sites[0]) }[view]

  return (
    <div className="su-stage" aria-hidden="true" inert>
      <div className="su-win">
        <div className="su-chrome">
          <ArrowLeft size={14} strokeWidth={1.75} />
          <ArrowRight size={14} strokeWidth={1.75} />
          <RotateCw size={12} strokeWidth={1.75} />
          <span className="su-url">
            {url !== 'New Tab' && <Favicon domain={url} size={14} />}
            {url}
          </span>
          {step === 'reach' ? <PinHint /> : <Puzzle size={14} strokeWidth={1.75} />}
        </div>
        <div className="su-screen" key={view}>
          {view === 'tab' && <TabView data={data} s={s} now={now} day={step === 'today' || step === 'ready' ? day : data.today} walled={walled} named={step === 'name'} />}
          {view === 'gate' && <GateView data={data} s={s} now={now} task={planned[0]} pausing={step === 'past' && Boolean(s.instead.trim())} asking={step === 'goal'} />}
          {view === 'page' && <PageView overlay={<OverlayCard v={sampleOverlays({ data, s, planned, now }).limit} />} kind="video" />}
          {view === 'work' && <PageView overlay={s.island && <Overlay v={sampleOverlays({ data, s, planned, now }).counting} />} kind="doc" />}
          {view === 'day' && <DayView s={s} />}
        </div>
      </div>
    </div>
  )
}

// The toolbar while you're pinning: the puzzle piece and its menu until LivingOS is there.
function PinHint() {
  const pinned = usePinned()
  return (
    <span className="su-tools">
      {pinned && <img src="icons/icon32.png" alt="" width="16" height="16" />}
      <span className={pinned ? '' : 'su-lit'}>
        <Puzzle size={14} strokeWidth={1.75} />
      </span>
      {pinned === false && (
        <span className="su-menu">
          <img src="icons/icon32.png" alt="" width="16" height="16" />
          LivingOS
          <span className="su-lit">
            <Pin size={13} strokeWidth={1.75} />
          </span>
        </span>
      )}
    </span>
  )
}

// The real new tab, for `day`, at the size of a full window and scaled to fit this one.
function TabView({ data, s, now, day, walled, named }) {
  const box = useRef(null)
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const read = () => setSize({ w: box.current.clientWidth, h: box.current.clientHeight })
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])

  const other = day !== data.today // planning tomorrow: that day, as it starts
  const at = other ? parseKey(day).setMinutes(hmToMin(s.dayStart)) : now
  const shown = { ...data, settings: s, today: day, tasks: data.tasks.map(withTaskDefaults), timer: null, ...(other ? { day: emptyDay() } : {}) }
  const { now: current } = nowAndNext(shown.tasks, null, day, minuteOf(at))
  const name = data.ntp.name.trim()
  // The first line of this hour's that says your name, so typing it shows.
  const line = greetingPool(at, true).find((t) => t.includes(', {name}'))
  const scale = size ? size.w / TAB_WIDTH : 1

  return (
    <div className="su-tab" ref={box}>
      {size && (
        <div className={`shell ntp${walled ? ' walled' : ''}`} style={{ width: TAB_WIDTH, height: size.h / scale, transform: `scale(${scale})` }}>
          <div className="top">
            <span className="top-date muted">{longDate(at)}</span>
          </div>
          <p className={`ntp-hello ${named ? 'su-named' : ''}`}>{fillGreeting(line, name)}</p>
          <div className="ntp-grid">
            <div className="ntp-search">
              <div className="search">
                <div className="search-field">
                  <SearchIcon size={20} strokeWidth={1.75} className="search-lead" />
                  <span className="su-search-text">Search Google or type a URL</span>
                </div>
              </div>
            </div>
            <DayStats data={shown} now={at} />
            <Schedule key={day} data={shown} now={at} current={current} onAdd={noop} onEdit={noop} />
            <div className="ntp-side">
              <TopPriority data={shown} now={at} onEdit={noop} onTally={noop} />
              <DeadlineList data={shown} onEdit={noop} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// The gate's card, or its pause once there's something to do instead.
function GateView({ data, s, now, task, pausing, asking }) {
  const goal = goalText(s, data.today)
  const title = task?.title ?? 'Essay'
  const lines = cardLines({ goal, task: task ?? { title }, nextStep: null, tasks: [], today: data.today, nowMin: minuteOf(now), visitNo: 1, usedMin: s.budgetMin, worthLine: null })
  return (
    <div className="su-gate">
      <div className={pausing ? 'su-breathe' : ''}>
        <Ring size={168} ticks={96} value={pausing ? 0.4 : 1} color={pausing ? 'var(--daylight)' : 'var(--rose)'}>
          <span className="su-gate-task">{title}</span>
        </Ring>
      </div>
      {pausing ? (
        <p className="su-gate-lines">
          <span className="su-bright">Instead: {s.instead.trim()}</span>
        </p>
      ) : (
        <>
          <p className="su-gate-q">{s.budgetMin ? `Your ${duration(s.budgetMin * 60)} is up.` : 'No scrolling today.'}</p>
          <p className="su-gate-lines">
            {asking && !goal && <span className="su-ghost">Your goal goes here</span>}
            {lines.map((l, i) => (
              <span key={l} className={goal && i === 0 ? 'su-bright' : ''}>
                {l}
              </span>
            ))}
          </p>
        </>
      )}
      <span className="su-gate-back">Back to {title}</span>
      {!pausing && <span className="su-gate-in">I still want in</span>}
    </div>
  )
}

// A page with nothing on it but shapes: a video site's grid, or a document. The overlay is the point.
function PageView({ overlay, kind }) {
  return (
    <div className={`su-page ${kind}`}>
      {kind === 'video'
        ? Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="su-vid">
              <span />
              <i />
              <i />
            </div>
          ))
        : Array.from({ length: 11 }, (_, i) => <i key={i} />)}
      <div className="su-corner">{overlay}</div>
    </div>
  )
}

// What happens across a day, on the hours and reminders chosen.
function DayView({ s }) {
  return (
    <ol className="su-day">
      {dayMoments(s).map((m) => (
        <li key={m.key} className={m.at ? '' : 'loose'}>
          <span className="su-day-at num">{m.at}</span>
          <span className="su-day-dot" />
          <span className="su-day-text">
            <b>{m.title}</b>
            {m.note && <span>{m.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}
