import { Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { addDays, parseKey } from '../shared/dates.js'
import { duration } from '../shared/format.js'
import { doneEarly, minLabel } from '../shared/plan.js'
import { HEAT_STEPS, joinSegs } from '../shared/timeStats.js'
import '../ui/events.css'

// The Time page's charts. Colour carries the kind of time: blue productive (a deeper blue for time
// added by you), rose distracted, grey other browsing; your plan wears your task colours. Every mark
// shows its numbers on hover and keyboard focus, and each chart has a table for screen readers.

export const KIND_NAME = { f: 'Productive', m: 'Added by you', d: 'Distracted', n: 'Other browsing' }

const clock = (sec) => minLabel(Math.round(sec / 60))
const shortDay = (key) => parseKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const longDay = (key) => parseKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

// A tooltip over its mark: the value leads, the name follows. `align` keeps it inside the card at the edges.
export function Tip({ title, rows, align = 'center', style }) {
  return (
    <span className={`tm-tip ${align}`} role="tooltip" style={style}>
      <span className="tm-tip-title">{title}</span>
      {rows.map((r) => (
        <span key={r.name} className="tm-tip-row">
          {r.kind && <i className={`tm-key ${r.kind}`} aria-hidden="true" />}
          <span className="tm-tip-name">{r.name}</span>
          <span className="num tm-tip-val">{r.value}</span>
        </span>
      ))}
    </span>
  )
}

const edge = (pct) => (pct < 14 ? 'start' : pct > 86 ? 'end' : 'center')

export function Legend({ kinds, extra }) {
  return (
    <div className="tm-legend">
      {kinds.map((k) => (
        <span key={k}>
          <i className={`tm-swatch ${k}`} aria-hidden="true" /> {KIND_NAME[k]}
        </span>
      ))}
      {extra}
    </div>
  )
}

// ---------- A day: your plan above what happened ----------

// Two lanes on one time axis: the planned blocks (`blocks` from layoutDay, in minutes) and the tracked
// segments by kind. `nowSec` draws a line at the time now, on today. `taskSec` is each task's tracked
// seconds that day, for the blocks' tooltips. `onMenu(e, task)` opens a block's right-click menu.
export function DayTimeline({ segs, blocks, hours, nowSec, taskSec, onMenu }) {
  const from = hours.first * 3600
  const to = hours.last * 3600
  const span = to - from
  const pct = (sec) => ((Math.min(Math.max(sec, from), to) - from) / span) * 100
  const shown = joinSegs(segs).filter(([a, b]) => b > from && a < to)
  const [tip, setTip] = useState(null) // { seg: index } | { block: index }
  const lane = useRef(null)

  const step = hours.last - hours.first > 14 ? 2 : 1
  const ticks = []
  for (let h = hours.first; h <= hours.last; h += step) ticks.push(h)

  function nearest(clientX) {
    const r = lane.current.getBoundingClientRect()
    const t = from + ((clientX - r.left) / r.width) * span
    let best = -1
    let dist = Infinity
    shown.forEach(([a, b], i) => {
      const d = t < a ? a - t : t > b ? t - b : 0
      if (d < dist) {
        dist = d
        best = i
      }
    })
    return dist <= span * 0.012 ? best : -1
  }

  function onKey(e) {
    if (!shown.length || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const at = tip?.seg ?? -1
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? shown.length - 1 : Math.min(Math.max(at + (e.key === 'ArrowRight' ? 1 : -1), 0), shown.length - 1)
    setTip({ seg: next })
  }

  const seg = tip?.seg != null ? shown[tip.seg] : null
  const block = tip?.block != null ? blocks[tip.block] : null

  return (
    <figure className="tm-figure tl" aria-label="Your plan and your time, through the day">
      <div className="tl-names" aria-hidden="true">
        <span>Plan</span>
        <span>Actual</span>
      </div>
      <div className="tl-plot">
        {ticks.map((h) => (
          <span key={h} className="tl-grid" style={{ left: `${pct(h * 3600)}%` }} />
        ))}

        <div className="tl-lane tl-plan">
          {blocks.map((b, i) => {
            const left = pct(b.start * 60)
            const width = pct(b.end * 60) - left
            if (width <= 0) return null
            return (
              <button
                key={b.task.id}
                className={`evt short tl-block ${b.task.done ? 'is-done' : ''} ${doneEarly(b.task) ? 'is-early' : ''}`}
                style={{
                  left: `${left}%`,
                  width: `calc(${width}% - 2px)`,
                  top: `${(b.col / b.cols) * 100}%`,
                  height: `calc(${100 / b.cols}% - ${b.cols > 1 ? 2 : 0}px)`,
                  '--c': colorHex(b.task.color) ?? undefined,
                }}
                aria-label={`${b.task.title}, ${minLabel(b.start)} to ${minLabel(b.end)}${b.task.done ? ', done' : ''}`}
                onContextMenu={(e) => onMenu(e, b.task)}
                onPointerEnter={() => setTip({ block: i })}
                onPointerLeave={() => setTip(null)}
                onFocus={() => setTip({ block: i })}
                onBlur={() => setTip(null)}
              >
                <span className="evt-title">
                  {b.task.done && <Check size={11} strokeWidth={2.25} aria-hidden="true" />}
                  <span>{b.task.title}</span>
                </span>
              </button>
            )
          })}
          {!blocks.length && <span className="tl-empty">Nothing planned</span>}
        </div>

        <div
          ref={lane}
          className="tl-lane tl-actual"
          tabIndex={0}
          aria-label="Tracked time. Use the arrow keys to go through it."
          onPointerMove={(e) => {
            const i = nearest(e.clientX)
            setTip(i < 0 ? null : { seg: i })
          }}
          onPointerLeave={() => setTip(null)}
          onKeyDown={onKey}
          onBlur={() => setTip(null)}
        >
          {shown.map(([a, b, k], i) => (
            <span key={`${a}${k}`} className={`tl-seg ${k} ${tip?.seg === i ? 'on' : ''}`} style={{ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` }} />
          ))}
          {!shown.length && <span className="tl-empty">Nothing tracked</span>}
        </div>

        {nowSec != null && nowSec > from && nowSec < to && <span className="tl-now" style={{ left: `${pct(nowSec)}%` }} aria-hidden="true" />}

        <div className="tl-axis" aria-hidden="true">
          {ticks.map((h) => (
            <span key={h} className="num" style={{ left: `${pct(h * 3600)}%` }}>
              {String(h).padStart(2, '0')}:00
            </span>
          ))}
        </div>

        {seg && (
          <Tip
            align={edge((pct(seg[0]) + pct(seg[1])) / 2)}
            style={{ left: `${(pct(seg[0]) + pct(seg[1])) / 2}%`, top: 'calc(100% + 2px)' }}
            title={`${clock(seg[0])} – ${clock(seg[1])}`}
            rows={[{ kind: seg[2], name: KIND_NAME[seg[2]], value: duration(seg[1] - seg[0]) }]}
          />
        )}
        {block && (
          <Tip
            align={edge((pct(block.start * 60) + pct(block.end * 60)) / 2)}
            style={{ left: `${(pct(block.start * 60) + pct(block.end * 60)) / 2}%`, bottom: 'calc(100% + 6px)' }}
            title={block.task.title}
            rows={[
              { name: `${minLabel(block.start)} – ${minLabel(block.end)}`, value: duration((block.end - block.start) * 60) },
              { kind: 'f', name: 'Tracked', value: duration(taskSec[block.task.id] ?? 0) },
              { name: block.task.done ? 'Done' : 'Not done', value: '' },
            ]}
          />
        )}
      </div>

      <Legend kinds={['f', 'm', 'd', 'n']} />

      <table className="sr-only">
        <caption>Planned blocks and tracked time</caption>
        <thead>
          <tr>
            <th>Time</th>
            <th>What</th>
            <th>Length</th>
          </tr>
        </thead>
        <tbody>
          {blocks.map((b) => (
            <tr key={b.task.id}>
              <td>{`${minLabel(b.start)} – ${minLabel(b.end)}`}</td>
              <td>{`Planned: ${b.task.title}${b.task.done ? ' (done)' : ''}`}</td>
              <td>{duration((b.end - b.start) * 60)}</td>
            </tr>
          ))}
          {shown.map(([a, b, k]) => (
            <tr key={`${a}${k}`}>
              <td>{`${clock(a)} – ${clock(b)}`}</td>
              <td>{KIND_NAME[k]}</td>
              <td>{duration(b - a)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

// ---------- A week: productive up, distracted down ----------

// One column a day on one scale: productive time up from the baseline (time added by you on top, in
// the deeper blue), distracted time down from it, and a dashed tick at the day's planned time.
// `days` are { key, focus, byYou, distracted, planned, done, count, hasData, future, today }. `onMenu(e, key)`
// opens a day's right-click menu, here and in the calendars below.
export function WeekBars({ days, onOpen, onMenu }) {
  const [tip, setTip] = useState(null)
  const H = 200
  const up = Math.ceil(Math.max(3600, ...days.map((d) => Math.max(d.focus, d.planned))) / 3600) * 3600
  const down = Math.ceil(Math.max(1800, ...days.map((d) => d.distracted)) / 1800) * 1800
  const scale = H / (up + down)
  const base = up * scale
  const step = up / 3600 > 6 ? 2 : 1
  const ticks = []
  for (let h = step; h * 3600 <= up; h += step) ticks.push(h)
  const px = (sec) => (sec > 0 ? Math.max(sec * scale, 2) : 0)

  return (
    <figure className="tm-figure wk" aria-label="Productive and distracted time each day">
      <div className="wk-plot" style={{ height: H }}>
        <div className="wk-rule base" style={{ top: base }}>
          <span className="num">0</span>
        </div>
        {ticks.map((h) => (
          <div key={h} className="wk-rule" style={{ top: base - h * 3600 * scale }}>
            <span className="num">{h}h</span>
          </div>
        ))}
        <div className="wk-rule" style={{ top: base + down * scale }}>
          <span className="num">{duration(down)}</span>
        </div>

        <div className="wk-cols">
          {days.map((d, i) => {
            const label = `${longDay(d.key)}: ${d.hasData ? `productive ${duration(d.focus)}, distracted ${duration(d.distracted)}` : d.future ? 'still to come' : 'no data'}${d.planned ? `, ${duration(d.planned)} planned` : ''}`
            return (
              <button
                key={d.key}
                className={`wk-col ${d.today ? 'today' : ''} ${d.future ? 'future' : ''}`}
                disabled={d.future}
                aria-label={label}
                onClick={() => onOpen(d.key)}
                onContextMenu={(e) => onMenu(e, d.key)}
                onPointerEnter={() => setTip(i)}
                onPointerLeave={() => setTip(null)}
                onFocus={() => setTip(i)}
                onBlur={() => setTip(null)}
              >
                <span className="wk-up" style={{ bottom: H - base }}>
                  {d.byYou > 0 && <span className="wk-bar m" style={{ height: px(d.byYou) }} />}
                  {d.focus - d.byYou > 0 && <span className={`wk-bar f ${d.byYou > 0 ? 'under' : ''}`} style={{ height: px(d.focus - d.byYou) }} />}
                </span>
                {d.distracted > 0 && <span className="wk-bar d" style={{ top: base + 2, height: px(d.distracted) }} />}
                {d.planned > 0 && <span className="wk-plan" style={{ top: base - d.planned * scale }} aria-hidden="true" />}
                {tip === i && (
                  <Tip
                    align={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'center'}
                    style={{ left: '50%', bottom: `calc(100% + 6px)` }}
                    title={`${longDay(d.key)}${d.today ? ', so far' : ''}`}
                    rows={
                      d.hasData || d.planned
                        ? [
                            { kind: 'f', name: 'Productive', value: duration(d.focus) },
                            ...(d.byYou ? [{ kind: 'm', name: 'Added by you', value: duration(d.byYou) }] : []),
                            { kind: 'd', name: 'Distracted', value: duration(d.distracted) },
                            ...(d.planned ? [{ kind: 'plan', name: 'Planned', value: duration(d.planned) }] : []),
                            ...(d.count ? [{ name: 'Tasks done', value: `${d.done} of ${d.count}` }] : []),
                          ]
                        : [{ name: d.future ? 'Still to come' : 'No data', value: '' }]
                    }
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div className="wk-x" aria-hidden="true">
        {days.map((d) => (
          <span key={d.key} className={`${d.today ? 'today' : ''} ${d.hasData || d.future ? '' : 'nodata'}`}>
            <span>{parseKey(d.key).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
            <span className="num">{d.today ? 'so far' : parseKey(d.key).getDate()}</span>
          </span>
        ))}
      </div>

      <Legend kinds={['f', 'm', 'd']} extra={<span><i className="tm-swatch plan" aria-hidden="true" /> Planned</span>} />

      <table className="sr-only">
        <caption>Productive and distracted time each day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Productive</th>
            <th>Added by you</th>
            <th>Distracted</th>
            <th>Planned</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.key}>
              <td>{longDay(d.key)}</td>
              <td>{d.hasData ? duration(d.focus) : 'No data'}</td>
              <td>{duration(d.byYou)}</td>
              <td>{duration(d.distracted)}</td>
              <td>{duration(d.planned)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

// ---------- A month or a year: a calendar in one hue ----------

const LEVEL_NAME = ['None', 'Under 30m', '30m to 1h', '1h to 2h', '2h to 4h', '4h or more']

// Arrow keys move through `keys`, the days that have come; the one in focus is the only tab stop.
function useRoving(keys, start, vertical) {
  const [at, setAt] = useState(null)
  const grid = useRef(null)
  const focusKey = at && keys.includes(at) ? at : start
  function onKeyDown(e) {
    const moves = vertical
      ? { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }
      : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    const by = moves[e.key]
    if (!by) return
    e.preventDefault()
    const next = addDays(focusKey, by)
    if (!keys.includes(next)) return
    setAt(next)
    grid.current?.querySelector(`[data-key="${next}"]`)?.focus()
  }
  return { grid, focusKey, onKeyDown }
}

// One day's square. `info` is { level, hasData, over, focus, distracted, done, count, future }.
function HeatCell({ dayKey, info, small, tabbable, tipAlign, onOpen, onMenu, number }) {
  const [hover, setHover] = useState(false)
  const label = `${longDay(dayKey)}: ${info.future ? 'still to come' : info.hasData ? `productive ${duration(info.focus)}, distracted ${duration(info.distracted)}${info.over ? ', over your limit' : ''}` : 'no data'}`
  return (
    <button
      data-key={dayKey}
      className={`hm-cell l${info.hasData ? info.level : 'x'} ${info.future ? 'future' : ''} ${small ? 'small' : ''}`}
      tabIndex={tabbable ? 0 : -1}
      disabled={info.future}
      aria-label={label}
      onClick={() => onOpen(dayKey)}
      onContextMenu={(e) => onMenu(e, dayKey)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      {number && <span className="hm-num num">{parseKey(dayKey).getDate()}</span>}
      {info.over && <span className="hm-over" aria-hidden="true" />}
      {hover && !info.future && (
        <Tip
          align={tipAlign}
          style={{ left: '50%', bottom: 'calc(100% + 6px)' }}
          title={longDay(dayKey)}
          rows={
            info.hasData
              ? [
                  { kind: 'f', name: 'Productive', value: duration(info.focus) },
                  { kind: 'd', name: 'Distracted', value: duration(info.distracted) },
                  ...(info.count ? [{ name: 'Tasks done', value: `${info.done} of ${info.count}` }] : []),
                ]
              : [{ name: 'No data', value: '' }]
          }
        />
      )}
    </button>
  )
}

export function HeatLegend() {
  return (
    <div className="tm-legend hm-legend">
      <span className="hm-scale">
        Less
        {[1, 2, 3, 4, 5].map((l) => (
          <i key={l} className={`hm-key l${l}`} title={LEVEL_NAME[l]} aria-hidden="true" />
        ))}
        More
      </span>
      <span>
        <i className="hm-key lx" aria-hidden="true" /> No data
      </span>
      <span>
        <i className="hm-key over" aria-hidden="true" /> Over your limit
      </span>
      <span className="sr-only">Productive time steps: {HEAT_STEPS.map((s) => duration(s)).join(', ')}</span>
    </div>
  )
}

function HeatTable({ keys, info }) {
  return (
    <table className="sr-only">
      <caption>Productive and distracted time by day</caption>
      <thead>
        <tr>
          <th>Day</th>
          <th>Productive</th>
          <th>Distracted</th>
        </tr>
      </thead>
      <tbody>
        {keys
          .filter((k) => !info(k).future)
          .map((k) => (
            <tr key={k}>
              <td>{longDay(k)}</td>
              <td>{info(k).hasData ? duration(info(k).focus) : 'No data'}</td>
              <td>{info(k).hasData ? duration(info(k).distracted) : ''}</td>
            </tr>
          ))}
      </tbody>
    </table>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// A month: a week to a row, each day a square with its date.
export function MonthHeat({ weeks, info, today, onOpen, onMenu }) {
  const keys = weeks.flat().filter(Boolean)
  const open = keys.filter((k) => !info(k).future)
  const { grid, focusKey, onKeyDown } = useRoving(open, open.includes(today) ? today : open[0], false)
  return (
    <figure className="tm-figure hm-month" aria-label="Productive time by day">
      <div className="hm-head" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="hm-grid" ref={grid} onKeyDown={onKeyDown}>
        {weeks.flat().map((k, i) =>
          k ? (
            <HeatCell key={k} dayKey={k} info={info(k)} number tabbable={k === focusKey} tipAlign={i % 7 === 0 ? 'start' : i % 7 === 6 ? 'end' : 'center'} onOpen={onOpen} onMenu={onMenu} />
          ) : (
            <span key={`blank${i}`} className="hm-blank" />
          ),
        )}
      </div>
      <HeatLegend />
      <HeatTable keys={keys} info={info} />
    </figure>
  )
}

// A year: a week to a column, Monday at the top, month names above the weeks they start in.
export function YearHeat({ weeks, info, today, onOpen, onMenu }) {
  const keys = weeks.flat().filter(Boolean)
  const open = keys.filter((k) => !info(k).future)
  const { grid, focusKey, onKeyDown } = useRoving(open, open.includes(today) ? today : open[0], true)
  const months = []
  weeks.forEach((w, col) => {
    const first = w.find((k) => k && k.endsWith('-01'))
    if (first || col === 0) months.push({ col, name: parseKey(first ?? w.find(Boolean)).toLocaleDateString('en-GB', { month: 'short' }) })
  })
  return (
    <figure className="tm-figure hm-year" aria-label="Productive time by day">
      <div className="hm-year-scroll">
        <div className="hm-year-inner" style={{ '--weeks': weeks.length }}>
          <div className="hm-months" aria-hidden="true">
            {months.map((m) => (
              <span key={m.col} style={{ gridColumn: m.col + 1 }}>
                {m.name}
              </span>
            ))}
          </div>
          <div className="hm-days" aria-hidden="true">
            <span>Mon</span>
            <span />
            <span>Wed</span>
            <span />
            <span>Fri</span>
            <span />
            <span />
          </div>
          <div className="hm-ygrid" ref={grid} onKeyDown={onKeyDown}>
            {weeks.map((w, col) =>
              w.map((k, row) =>
                k ? (
                  <HeatCell key={k} dayKey={k} info={info(k)} small tabbable={k === focusKey} tipAlign={col < 4 ? 'start' : col > weeks.length - 5 ? 'end' : 'center'} onOpen={onOpen} onMenu={onMenu} />
                ) : (
                  <span key={`b${col}-${row}`} className="hm-blank small" />
                ),
              ),
            )}
          </div>
        </div>
      </div>
      <HeatLegend />
      <HeatTable keys={keys} info={info} />
    </figure>
  )
}

export { shortDay, longDay }
