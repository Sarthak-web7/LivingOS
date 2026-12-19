import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { hmToMin, parseKey, secOfDay, weekOf } from '../shared/dates.js'
import { duration } from '../shared/format.js'
import { dayStoreKey, distractedSeconds, focusedSeconds, normalizeDay } from '../shared/store.js'
import { matchDomain, siteName } from '../shared/sites.js'
import { Favicon } from '../ui/Favicon.jsx'
import { useNow } from '../ui/hooks.js'

// Seconds of each kind inside [from, to) seconds-of-day.
function within(segs, from, to) {
  const out = { f: 0, d: 0, n: 0 }
  for (const [a, b, k] of segs) {
    const s = Math.max(a, from)
    const e = Math.min(b, to)
    if (e > s) out[k] += e - s
  }
  return out
}

function useWeek(today) {
  const keys = weekOf(today)
  const [days, setDays] = useState(null)
  useEffect(() => {
    const storeKeys = keys.map((k) => dayStoreKey(k))
    const read = () =>
      chrome.storage.local.get(storeKeys).then((r) => setDays(keys.map((k) => ({ key: k, day: normalizeDay(r[dayStoreKey(k)]) }))))
    read()
    const onChanged = (changes, area) => area === 'local' && storeKeys.some((k) => k in changes) && read()
    chrome.storage.onChanged.addListener(onChanged)
    return () => chrome.storage.onChanged.removeListener(onChanged)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])
  return days
}

export function Time({ data }) {
  const now = useNow(5000)
  const [range, setRange] = useState('today')
  const week = useWeek(data.today)
  const { settings, tasks, focus } = data

  useEffect(() => {
    document.title = 'LivingOS · Time'
  }, [])

  if (!week) return null

  // The focus stretch in progress counts as part of today.
  const liveDay = { ...data.day, segs: [...data.day.segs] }
  if (focus?.runningSince) liveDay.segs.push([secOfDay(focus.runningSince), secOfDay(now), 'f'])
  const days = week.map((w) => (w.key === data.today ? { ...w, day: liveDay } : w))
  const pool = range === 'today' ? [liveDay] : days.map((d) => d.day)

  const focused = pool.reduce((s, d) => s + focusedSeconds(d), 0)
  const distracted = pool.reduce((s, d) => s + distractedSeconds(d), 0)
  const other = pool.reduce((s, d) => s + d.segs.reduce((x, [a, b, k]) => (k === 'n' ? x + b - a : x), 0), 0)
  const turnedBack = pool.reduce((s, d) => s + d.gate.back, 0)

  const sites = {}
  const perTask = {}
  for (const d of pool) {
    for (const [host, sec] of Object.entries(d.sites)) sites[host] = (sites[host] ?? 0) + sec
    for (const [id, sec] of Object.entries(d.tasks)) perTask[id] = (perTask[id] ?? 0) + sec
  }
  if (focus?.runningSince && range) perTask[focus.taskId] = (perTask[focus.taskId] ?? 0) + Math.max(0, Math.floor((now - focus.runningSince) / 1000))

  const columns =
    range === 'today'
      ? hourColumns(liveDay, settings)
      : days.map(({ key, day }) => {
          const t = within(day.segs, 0, 86400)
          return { label: parseKey(key).toLocaleDateString('en-GB', { weekday: 'short' }), title: parseKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }), f: t.f, d: t.d }
        })

  const budget = settings.budgetMin * 60 * (range === 'today' ? 1 : 7)

  return (
    <div className="shell page">
      <header className="top">
        <a className="link page-back" href="#/">
          <ArrowLeft size={14} strokeWidth={1.5} /> Home
        </a>
        <div className="segmented" role="tablist" aria-label="Range">
          {['today', 'week'].map((r) => (
            <button key={r} role="tab" aria-selected={range === r} onClick={() => setRange(r)}>
              {r === 'today' ? 'Today' : 'This week'}
            </button>
          ))}
        </div>
      </header>

      <section className="stats">
        <div className="stat hero">
          <span className="label">Focused</span>
          <span className="mono stat-value">{duration(focused)}</span>
        </div>
        <div className="stat">
          <span className="label">Distracted</span>
          <span className={`mono stat-value small ${distracted > budget / 2 ? 'rose-c' : ''}`}>{duration(distracted)}</span>
          <span className="muted small">of {duration(budget)} budget</span>
        </div>
        <div className="stat">
          <span className="label">Other browsing</span>
          <span className="mono stat-value small">{duration(other)}</span>
        </div>
        <div className="stat">
          <span className="label">Turned back</span>
          <span className="mono stat-value small">{turnedBack}</span>
          <span className="muted small">at the gate</span>
        </div>
      </section>

      <BarChart columns={columns} unit={range === 'today' ? 'hour' : 'day'} />

      <div className="time-lists">
        <section>
          <h2 className="label">Sites</h2>
          <RankList
            rows={Object.entries(sites)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 12)
              .map(([host, sec]) => {
                const listed = matchDomain(host, settings.sites)
                return {
                  id: host,
                  icon: <Favicon domain={host} size={16} />,
                  name: siteName(host),
                  note: listed ? 'Distracting' : null,
                  sec,
                  kind: listed ? 'd' : 'n',
                }
              })}
            empty="Nothing tracked yet. Browse with Chrome in front and it shows up here."
          />
        </section>
        <section>
          <h2 className="label">Tasks</h2>
          <RankList
            rows={Object.entries(perTask)
              .sort((a, b) => b[1] - a[1])
              .map(([id, sec]) => ({ id, name: tasks.find((t) => t.id === id)?.title ?? 'Deleted task', sec, kind: 'f' }))}
            empty="No focus time yet. Start focus on a task from Home."
          />
        </section>
      </div>
    </div>
  )
}

function hourColumns(day, settings) {
  const startH = Math.floor(hmToMin(settings.dayStart) / 60)
  const endH = Math.ceil(hmToMin(settings.dayEnd) / 60)
  // Widen the range when there is activity outside the day's hours.
  let first = startH
  let last = endH
  for (const [a, b, k] of day.segs) {
    if (k === 'n') continue
    first = Math.min(first, Math.floor(a / 3600))
    last = Math.max(last, Math.ceil(b / 3600))
  }
  const cols = []
  for (let h = first; h < Math.min(last, 24); h++) {
    const t = within(day.segs, h * 3600, (h + 1) * 3600)
    const label = String(h).padStart(2, '0')
    cols.push({ label, title: `${label}:00–${String(h + 1).padStart(2, '0')}:00`, f: t.f, d: t.d })
  }
  return cols
}

// Stacked columns: focused (bottom) and distracted (top), one baseline, hairline grid.
function BarChart({ columns, unit }) {
  const [hover, setHover] = useState(null)
  const peak = Math.max(...columns.map((c) => c.f + c.d), 1)
  // Hours top out at 60 min; days scale to clean hour steps.
  const max = unit === 'hour' ? 3600 : Math.ceil(peak / 3600) * 3600
  const ticks = unit === 'hour' ? [0, 1800, 3600] : Array.from({ length: max / 3600 + 1 }, (_, i) => i * 3600).filter((_, i, a) => a.length <= 6 || i % 2 === 0)
  const tick = (s) => (unit === 'hour' ? `${s / 60}m` : `${s / 3600}h`)
  const H = 160

  return (
    <figure className="chart" aria-label={`Focused and distracted time per ${unit}`}>
      <div className="chart-legend">
        <span><i className="swatch focus" /> Focused</span>
        <span><i className="swatch distract" /> Distracted</span>
      </div>
      <div className="chart-plot" style={{ height: H }}>
        {ticks.map((t) => (
          <div key={t} className="chart-grid" style={{ bottom: (t / max) * H }}>
            <span className="mono">{tick(t)}</span>
          </div>
        ))}
        <div className="chart-cols">
          {columns.map((c, i) => {
            const fh = (c.f / max) * H
            const dh = (c.d / max) * H
            return (
              <div
                key={c.title}
                className="chart-col"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${c.title}: focused ${duration(c.f)}, distracted ${duration(c.d)}`}
              >
                <div className="chart-stack">
                  {c.d > 0 && <div className="bar distract" style={{ height: Math.max(dh, 2) }} />}
                  {c.f > 0 && <div className={`bar focus ${c.d > 0 ? 'under' : ''}`} style={{ height: Math.max(fh, 2) }} />}
                </div>
                <span className="chart-x mono">{c.label}</span>
                {hover === i && (
                  <div className="tooltip" role="tooltip">
                    <div className="tooltip-title">{c.title}</div>
                    <div><i className="swatch focus" /> Focused <span className="mono">{duration(c.f)}</span></div>
                    <div><i className="swatch distract" /> Distracted <span className="mono">{duration(c.d)}</span></div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <table className="sr-only">
        <caption>Focused and distracted time per {unit}</caption>
        <thead>
          <tr><th>{unit}</th><th>Focused</th><th>Distracted</th></tr>
        </thead>
        <tbody>
          {columns.map((c) => (
            <tr key={c.title}><td>{c.title}</td><td>{duration(c.f)}</td><td>{duration(c.d)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function RankList({ rows, empty }) {
  if (!rows.length) return <p className="muted small empty">{empty}</p>
  const max = rows[0].sec || 1
  return (
    <ul className="rank">
      {rows.map((r) => (
        <li key={r.id} className="rank-row">
          <span className="rank-name">
            {r.icon}
            <span className="rank-text">{r.name}</span>
            {r.note && <span className="tag-pill">{r.note}</span>}
          </span>
          <span className="rank-bar-wrap">
            <span className={`rank-bar ${r.kind}`} style={{ width: `${Math.max((r.sec / max) * 100, 1.5)}%` }} />
          </span>
          <span className="mono rank-value">{duration(r.sec)}</span>
        </li>
      ))}
    </ul>
  )
}
