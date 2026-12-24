import { ArrowLeft, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { parseKey, secOfDay } from '../shared/dates.js'
import { duration } from '../shared/format.js'
import { limitLeftSec } from '../shared/gateFlow.js'
import { layoutDay } from '../shared/plan.js'
import { blockMenu, workMenu } from '../shared/planMenu.js'
import { changeSettings } from '../shared/settings.js'
import { hostMatches, matchDomain, siteName } from '../shared/sites.js'
import { dayStoreKey, distractedSeconds, liveDay, normalizeDay } from '../shared/store.js'
import { siteDomain } from '../shared/tasksites.js'
import { dayCellMenu, numbersText, rangeGroups, siteMenu } from '../shared/timeMenu.js'
import {
  beforeLine,
  blockSpread,
  dayHours,
  dayInsight,
  dayPlan,
  focusWindows,
  heatLevel,
  kindsWithin,
  rangeInsight,
  rangeKeys,
  RANGES,
  rangeTitle,
  shiftAnchor,
  summarize,
  taskRows,
  trackedSeconds,
  usualFocus,
  usualKeys,
  WEEKDAY_DAYS,
  weekdayAverages,
  weeksOf,
  WINDOW_DAYS,
} from '../shared/timeStats.js'
import { Favicon } from '../ui/Favicon.jsx'
import { go, useNow } from '../ui/hooks.js'
import { BookmarksBar } from './BookmarksBar.jsx'
import { CustomizePanel } from './Customize.jsx'
import { SettingsPanel } from './Settings.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { DayTimeline, longDay, MonthHeat, Tip, WeekBars, YearHeat } from './TimeCharts.jsx'
import { TopNav } from './TopNav.jsx'
import { usePage } from './usePage.jsx'
import { useTaskActions } from './useTaskActions.jsx'
import { GlassDefs, useWallpaper } from './Wallpaper.jsx'
import './ntp.css'
import './wallpaper.css'
import './time.css'

const RANGE_KEY = 'livingos.timeRange'
const RANGE_NAME = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }
const noop = () => {}
const pct = (share) => `${Math.round(share * 100)}%`
const hh = (h) => `${String(h).padStart(2, '0')}:00`

// Day records for a range, and for a day the four before it on its weekday (your usual for it):
// { range, anchor, map } with key -> record, null where nothing was kept. Until a new range's records
// are in, the last range's stay up, so the page never flashes empty. Today's record isn't read here:
// the page has it live, with the timer's running stretch.
function useRecords(range, anchor, today) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const keys = [...rangeKeys(range, anchor), ...(range === 'day' ? usualKeys(anchor) : [])].filter((k) => k !== today)
    const storeKeys = keys.map((k) => dayStoreKey(k))
    const watched = new Set(storeKeys)
    let live = true
    const read = () =>
      chrome.storage.local.get(storeKeys).then((r) => {
        if (live) setState({ range, anchor, map: new Map(keys.map((k) => [k, r[dayStoreKey(k)] ? normalizeDay(r[dayStoreKey(k)]) : null])) })
      })
    read()
    const onChanged = (changes, area) => area === 'local' && Object.keys(changes).some((k) => watched.has(k)) && read()
    chrome.storage.onChanged.addListener(onChanged)
    return () => {
      live = false
      chrome.storage.onChanged.removeListener(onChanged)
    }
  }, [range, anchor, today])
  return state
}

// Where your time went, measured against what you meant to do with it: a day, week, month or year
// at a time. One line up top says what stands out; four tiles hold your plan, your productive time,
// your daily limit and the gate; then a chart, and what's behind the numbers. It sits on the
// new tab's photo and glass, under the same bookmarks bar and top bar, like the Plan page. Right-click a task,
// a site, a day or the page for what you can do with it.
export function Time({ data, onShortcuts }) {
  const { settings, timer, today, ntp } = data
  const [panel, setPanel] = useState(null) // 'customize' | 'settings'
  const [preview, setPreview] = useState({})
  const { walled, look } = useWallpaper(ntp, preview)
  const previewLook = useCallback((patch) => setPreview((p) => (patch ? { ...p, ...patch } : {})), [])
  const closePanel = useCallback(() => {
    setPanel(null)
    setPreview({})
  }, [])
  const now = useNow(10_000)
  const [range, setRange] = useState(() => (RANGES.includes(localStorage.getItem(RANGE_KEY)) ? localStorage.getItem(RANGE_KEY) : 'day'))
  const [anchor, setAnchor] = useState(today)
  const [dialog, setDialog] = useState(null) // TaskDialog: { task } or { initial }
  const shown = useRecords(range, anchor, today)

  useEffect(() => {
    document.title = 'Time'
  }, [])

  useEffect(() => {
    localStorage.setItem(RANGE_KEY, range)
  }, [range])

  const holdsToday = rangeKeys(range, anchor).includes(today)
  const nextFrom = rangeKeys(range, shiftAnchor(range, anchor, 1))[0]
  // A range that holds today opens on today when you switch, rather than on its first day.
  const pick = (r) => {
    if (holdsToday) setAnchor(today)
    setRange(r)
  }
  const openDay = (key) => {
    setRange('day')
    setAnchor(key)
  }

  const live = liveDay(data.day, timer, now)
  const view = shown && buildView(shown, data, live, now)
  const atEnd = nextFrom > today
  const step = (n) => setAnchor(shiftAnchor(range, anchor, n))

  const act = useTaskActions({ data, now, onEdit: (task) => setDialog({ task }) })
  const { at, filled } = act
  const copy = (text, said) => navigator.clipboard.writeText(text).then(() => act.plan.say(said), () => act.plan.say("Couldn't copy"))
  const page = usePage({
    page: 'time',
    data,
    act,
    walled,
    look,
    run: {
      'new-task': () => setDialog({ initial: {} }),
      customize: () => setPanel('customize'),
      settings: () => setPanel('settings'),
      shortcuts: onShortcuts,
      today: () => setAnchor(today),
      ...Object.fromEntries(RANGES.map((r) => [r, () => pick(r)])),
      prev: () => step(-1),
      next: () => void (atEnd || step(1)),
      numbers: () => view && copy(numbersText({ title: rangeTitle(view.range, view.anchor, today), ...view.s, limit: view.s.budget, ...view.s.plan }), 'Copied the numbers'),
    },
    own: rangeGroups({ range, atToday: holdsToday, atEnd }),
  })

  // ----- Right-click menus -----
  const base = { all: data.tasks, filled, at, timer, gated: settings.sites, page: 'time' }
  const onBlockMenu = (e, task) => page.openMenu(e, 'Task actions', blockMenu({ ...base, tasks: [task] }), (row, inside, rect) => act.doTasks(row, inside, [task.id], rect))
  const onWorkMenu = (e, task) => page.openMenu(e, 'Task actions', workMenu({ ...base, task }), (row, inside, rect) => act.doWork(row, inside, task.id, rect))
  // `numbers` are that day's, from the chart.
  const onDayMenu = (e, key, numbers) =>
    page.openMenu(e, 'Day actions', dayCellMenu(), ({ id }) => {
      if (id === 'open-day') openDay(key)
      else if (id === 'show') go(`/plan?day=${key}`)
      else copy(numbersText({ title: longDay(key), limit: settings.budgetMin * 60, ...numbers }), 'Copied the numbers')
    })
  const onSiteMenu = (e, { host, kind }) => {
    const used = limitLeftSec(settings.budgetMin, distractedSeconds(data.day)) <= 0
    page.openMenu(e, 'Site actions', siteMenu({ host, kind, tasks: page.startable, used }), (row) => {
      const does = {
        open: () => chrome.tabs.create({ url: `https://${host}` }),
        settings: () => setPanel('settings'),
        count: () => act.countSite(row.arg, host, !row.checked),
        limit: async () => {
          await changeSettings((s) => ({ sites: [...new Set([...s.sites, host])] }))
          act.plan.say(`${siteName(host)} is on your daily limit`)
        },
        copy: () => copy(`https://${host}`, 'Copied the address'),
      }
      does[row.id]()
    })
  }

  return (
    <div className={`time ntp${walled ? ' walled' : ''}${walled && look.bend ? ' bend' : ''}${ntp.bookmarks ? ' with-bar' : ''}`}>
      {walled && <GlassDefs />}
      {ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={noop} />}
      <header className="top">
        <a className="link page-back" href="#/">
          <ArrowLeft size={14} strokeWidth={1.5} /> Home
        </a>
        <TopNav current="time" data={data} onCustomize={() => setPanel('customize')} onSettings={() => setPanel('settings')} onMenu={page.openMenu} offer={act.offer} />
      </header>

      <main className="tm-main">
        <section className="tm-card tm-bar" aria-label="Range">
          <div className="tm-bar-row">
            <button className="chip" disabled={holdsToday} onClick={() => setAnchor(today)}>
              Today
            </button>
            <div className="tm-arrows">
              <button className="icon-btn" aria-label={`Previous ${range}`} onClick={() => step(-1)}>
                <ChevronLeft size={18} strokeWidth={1.75} />
              </button>
              <button className="icon-btn" aria-label={`Next ${range}`} disabled={atEnd} onClick={() => step(1)}>
                <ChevronRight size={18} strokeWidth={1.75} />
              </button>
            </div>
            <h1 className="tm-title">{rangeTitle(range, anchor, today)}</h1>
            <span className="tm-grow" />
            <div className="segmented" role="tablist" aria-label="Range">
              {RANGES.map((r) => (
                <button key={r} role="tab" aria-selected={range === r} onClick={() => pick(r)}>
                  {RANGE_NAME[r]}
                </button>
              ))}
            </div>
          </div>
          <p className="tm-insight" aria-live="polite">
            {view?.insight ?? ''}
          </p>
        </section>

        {view && (
          <div className={`tm-body ${shown.range !== range || shown.anchor !== anchor ? 'stale' : ''}`}>
            <Tiles s={view.s} />
            <ChartCard view={view} data={data} now={now} onOpen={openDay} onMenu={onDayMenu} onBlockMenu={onBlockMenu} />
            <div className="tm-pair">
              <TasksCard tasks={data.tasks} past={view.past} perTask={view.s.perTask} onMenu={onWorkMenu} />
              <SitesCard sites={view.s.sites} gated={settings.sites} tasks={data.tasks} onMenu={onSiteMenu} />
            </div>
            <div className="tm-pair">
              <FocusCard blocks={view.s.blocks} />
              <GateCard gate={view.s.gate} days={view.range === 'week' || view.range === 'month' ? view.keys.map((key) => ({ key, record: key <= today ? view.recordOf(key) : null })) : null} />
            </div>
            {(view.range === 'month' || view.range === 'year') && <PatternsCard days={view.days} settings={settings} />}
          </div>
        )}
      </main>

      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={data.tasks} today={today} dayStart={settings.dayStart} timerId={timer?.taskId} gated={settings.sites} splits change={act.inDialog(dialog.task)} onClose={() => setDialog(null)} />}
      {act.layer}
      {page.layer}
      {panel === 'customize' && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closePanel} onPreview={previewLook} />}
      {panel === 'settings' && <SettingsPanel data={data} onClose={closePanel} />}
    </div>
  )
}

// Everything the page shows for the range whose records are in.
function buildView({ range, anchor, map }, data, live, now) {
  const { tasks, today, settings } = data
  const budgetSec = settings.budgetMin * 60
  const keys = rangeKeys(range, anchor)
  const recordOf = (k) => (k === today ? live : (map.get(k) ?? null))
  const past = keys.filter((k) => k <= today)
  const days = past.map((key) => ({ key, record: recordOf(key) }))
  const s = summarize(days, tasks, budgetSec)
  const holdsToday = keys.includes(today)
  const focusOf = (record) => {
    const k = record ? kindsWithin(record.segs) : null
    return k ? k.f + k.m : 0
  }
  const insight =
    range === 'day'
      ? dayInsight({ key: anchor, focus: s.focus, usual: usualFocus(map, anchor, holdsToday ? secOfDay(now) : 86400), live: holdsToday, planned: s.plan.planned })
      : rangeInsight(range, days.map((d) => ({ key: d.key, focus: focusOf(d.record) })))
  const before = range === 'day' ? null : beforeLine(days, settings.baselineMin)
  return { range, anchor, keys, past, days, s, insight: [insight, before].filter(Boolean).join('. '), recordOf, holdsToday, budgetSec }
}

// ---------- The four tiles ----------

function Tile({ label, hint, value, tone, meter, kind, sub, subTone }) {
  return (
    <div className="tm-card tm-tile" title={hint}>
      <span className="label">{label}</span>
      <span className={`tm-value ${tone ?? ''}`}>{value}</span>
      <span className={`tm-meter ${meter != null ? kind : ''}`} aria-hidden="true">
        {meter != null && <span style={{ width: `${Math.min(meter, 1) * 100}%` }} />}
      </span>
      <span className={`tm-sub ${subTone ?? ''}`}>{sub}</span>
      <span className="sr-only">{hint}</span>
    </div>
  )
}

function Tiles({ s }) {
  const { plan, focus, distracted, budget, gate } = s
  const over = distracted > budget
  return (
    <section className="tm-tiles" aria-label="Summary">
      <Tile
        label="Tasks done"
        hint="Tasks planned for these days that are done. Top tasks are the ones you gave Top priority."
        value={
          <>
            {plan.done}
            <span className="tm-of"> of {plan.count}</span>
          </>
        }
        meter={plan.count ? plan.done / plan.count : null}
        kind="plain"
        sub={plan.top ? `Top tasks ${plan.topDone} of ${plan.top}` : !plan.count ? 'Nothing planned' : plan.done === plan.count ? 'All done' : `${plan.count - plan.done} left`}
      />
      <Tile
        label="Productive"
        hint={`Time on your tasks' sites, plus time you added with the timer or after being away${s.byYou ? `: ${duration(s.byYou)} of it` : ''}.`}
        value={duration(focus)}
        meter={plan.planned ? focus / plan.planned : null}
        kind="f"
        sub={plan.planned ? (focus >= plan.planned ? `${duration(plan.planned)} planned, reached` : `of ${duration(plan.planned)} planned`) : 'Nothing planned'}
      />
      <Tile
        label="Distracted"
        hint="Time on your blocked sites, against your daily limit for each of these days."
        value={duration(distracted)}
        tone={distracted >= budget / 2 ? 'rose-c' : ''}
        meter={budget ? distracted / budget : 1}
        kind="d"
        sub={over ? `${duration(distracted - budget)} over your limit` : `of ${duration(budget)} limit`}
        subTone={over ? 'rose-c' : ''}
      />
      <Tile
        label="Turned back"
        hint="Times you went back at the gate, out of the visits it stopped: past your limit, or in a locked block."
        value={gate.visits ? pct(gate.back / gate.visits) : 'None'}
        meter={gate.visits ? gate.back / gate.visits : null}
        kind="plain"
        sub={gate.visits ? `${gate.back} of ${gate.visits} blocked visits` : 'No blocked visits'}
      />
    </section>
  )
}

// ---------- The chart ----------

function ChartCard({ view, data, now, onOpen, onMenu, onBlockMenu }) {
  const { range, anchor, keys, s, recordOf, holdsToday, budgetSec } = view
  const { tasks, today, settings } = data

  if (range === 'day') {
    const record = recordOf(anchor)
    const segs = record?.segs ?? []
    const blocks = layoutDay(tasks, [], anchor).blocks
    return (
      <section className="tm-card tm-chart" aria-label="Plan and actual">
        <DayTimeline segs={segs} blocks={blocks} hours={dayHours(segs, blocks, settings)} nowSec={holdsToday ? secOfDay(now) : null} taskSec={record?.tasks ?? {}} onMenu={onBlockMenu} />
      </section>
    )
  }

  const info = new Map(
    keys.map((key) => {
      if (key > today) return [key, { future: true }]
      const record = recordOf(key)
      const k = record ? kindsWithin(record.segs) : { f: 0, m: 0, d: 0, n: 0 }
      const plan = dayPlan(tasks, key)
      const hasData = trackedSeconds(record) > 0
      return [key, { future: false, hasData, level: heatLevel(k.f + k.m), over: hasData && k.d > budgetSec, focus: k.f + k.m, byYou: k.m, distracted: k.d, planned: plan.planned, done: plan.done, count: plan.count }]
    }),
  )
  const onDayMenu = (e, key) => onMenu(e, key, info.get(key))
  // A week counts all seven, fresh each Monday; a month or a year, the days you tracked.
  const of = range === 'week' ? 7 : s.dataDays

  return (
    <section className="tm-card tm-chart" aria-label="Each day">
      <header className="tm-card-head">
        <h2 className="label">Each day</h2>
        <span className="muted small" title="Days within your daily limit with every planned task done">
          On track <span className="num">{s.onTrack}</span> of <span className="num">{of}</span> {range === 'week' ? 'days' : 'tracked days'}
        </span>
      </header>
      {range === 'week' && <WeekBars days={keys.map((key) => ({ key, today: key === today, ...(info.get(key).future ? { future: true, focus: 0, byYou: 0, distracted: 0, planned: dayPlan(tasks, key).planned } : info.get(key)) }))} onOpen={onOpen} onMenu={onDayMenu} />}
      {range === 'month' && <MonthHeat weeks={weeksOf('month', anchor)} info={(k) => info.get(k)} today={today} onOpen={onOpen} onMenu={onDayMenu} />}
      {range === 'year' && <YearHeat weeks={weeksOf('year', anchor)} info={(k) => info.get(k)} today={today} onOpen={onOpen} onMenu={onDayMenu} />}
    </section>
  )
}

// ---------- Behind the numbers ----------

function More({ rows, shown, open, onToggle }) {
  if (rows <= shown) return null
  return (
    <button className="link tm-more" onClick={onToggle}>
      {open ? 'Show fewer' : `Show all ${rows}`}
    </button>
  )
}

// Each task's productive time against the time planned for it, with a tick on the ones done. A repeated
// task is one row, with its number of sessions.
function TasksCard({ tasks, past, perTask, onMenu }) {
  const [all, setAll] = useState(false)
  const rows = taskRows(tasks, past, perTask).map((r) => ({ ...r, title: r.task?.title || 'Deleted task' }))
  const max = Math.max(1, ...rows.map((r) => Math.max(r.planned, r.actual)))

  return (
    <section className="tm-card tm-list" aria-label="Tasks">
      <header className="tm-card-head">
        <h2 className="label">Tasks</h2>
        <span className="tm-legend-inline muted small">
          <i className="tm-swatch f" aria-hidden="true" /> Productive <i className="tm-swatch planned" aria-hidden="true" /> Planned
        </span>
      </header>
      {!rows.length && <p className="tm-empty">Nothing planned or tracked</p>}
      <ul className="tm-rows">
        {(all ? rows : rows.slice(0, 6)).map((r) => (
          <li key={r.id} className="tm-row" onContextMenu={(e) => r.task && onMenu(e, r.task)} aria-label={`${r.title}${r.sessions > 1 ? `, ${r.sessions} sessions` : ''}: ${duration(r.actual)} productive${r.planned ? ` of ${duration(r.planned)} planned` : ''}${r.done ? ', done' : ''}`}>
            <span className="tm-row-name">
              <i className="tm-dot" style={{ '--c': colorHex(r.task?.color) ?? 'var(--ash)' }} aria-hidden="true" />
              <span className="tm-row-text">{r.title}</span>
              {r.sessions > 1 && <span className="tm-sessions num" aria-hidden="true">×{r.sessions}</span>}
              {r.done && <Check className="tm-done" size={13} strokeWidth={2.25} aria-hidden="true" />}
            </span>
            <span className="tm-track" aria-hidden="true">
              {r.actual > 0 && <span className="tm-fill f" style={{ width: `${Math.max((r.actual / max) * 100, 1)}%` }} />}
              {r.planned > 0 && <span className="tm-planned" style={{ width: `${(r.planned / max) * 100}%` }} />}
            </span>
            <span className="tm-row-val num" aria-hidden="true">
              {duration(r.actual)}
              {r.planned > 0 && <span className="muted"> of {duration(r.planned)}</span>}
            </span>
          </li>
        ))}
      </ul>
      <More rows={rows.length} shown={6} open={all} onToggle={() => setAll(!all)} />
    </section>
  )
}

// Where the browsing went: blocked sites in rose, your tasks' sites in blue, the rest in grey.
function SitesCard({ sites, gated, tasks, onMenu }) {
  const [all, setAll] = useState(false)
  const taskDomains = [...new Set(tasks.flatMap((t) => [...(t.sites ?? []), ...(t.helpers ?? [])].map(siteDomain)))]
  const rows = Object.entries(sites)
    .sort((a, b) => b[1] - a[1])
    .map(([host, sec]) => ({ host, sec, kind: matchDomain(host, gated) ? 'd' : taskDomains.some((d) => hostMatches(host, d)) ? 'f' : 'n' }))
  const max = rows[0]?.sec || 1

  return (
    <section className="tm-card tm-list" aria-label="Sites">
      <header className="tm-card-head">
        <h2 className="label">Sites</h2>
        <span className="tm-legend-inline muted small">
          <i className="tm-swatch f" aria-hidden="true" /> Task sites <i className="tm-swatch d" aria-hidden="true" /> Blocked
        </span>
      </header>
      {!rows.length && <p className="tm-empty">Nothing tracked</p>}
      <ul className="tm-rows">
        {(all ? rows : rows.slice(0, 5)).map((r) => (
          <li key={r.host} className="tm-row" onContextMenu={(e) => onMenu(e, r)} aria-label={`${siteName(r.host)}: ${duration(r.sec)}${r.kind === 'd' ? ', blocked' : ''}`}>
            <span className="tm-row-name">
              <Favicon domain={r.host} size={16} />
              <span className="tm-row-text">{siteName(r.host)}</span>
            </span>
            <span className="tm-track" aria-hidden="true">
              <span className={`tm-fill ${r.kind}`} style={{ width: `${Math.max((r.sec / max) * 100, 1)}%` }} />
            </span>
            <span className="tm-row-val num" aria-hidden="true">
              {duration(r.sec)}
            </span>
          </li>
        ))}
      </ul>
      <More rows={rows.length} shown={5} open={all} onToggle={() => setAll(!all)} />
    </section>
  )
}

// Small columns, one hue for the one that stands out and grey for the rest.
function Columns({ items, label, small }) {
  const [tip, setTip] = useState(null)
  const max = Math.max(...items.map((i) => i.value), 0) || 1
  return (
    <div className={`tm-cols ${small ? 'small' : ''}`} role="list" aria-label={label}>
      {items.map((it, i) => (
        <span
          key={it.key}
          role="listitem"
          tabIndex={0}
          className={`tm-colw ${it.best ? 'best' : ''}`}
          aria-label={`${it.name}: ${it.text}`}
          onPointerEnter={() => setTip(i)}
          onPointerLeave={() => setTip(null)}
          onFocus={() => setTip(i)}
          onBlur={() => setTip(null)}
        >
          <span className="tm-colbar">
            <span style={{ height: `${it.value > 0 ? Math.max((it.value / max) * 100, 3) : 0}%` }} />
          </span>
          <span className="tm-colx num">{it.short}</span>
          {tip === i && <Tip align={i === 0 ? 'start' : i === items.length - 1 ? 'end' : 'center'} style={{ left: '50%', bottom: 'calc(100% + 6px)' }} title={it.name} rows={it.rows} />}
        </span>
      ))}
    </div>
  )
}

// Stretches of 15 minutes or more of productive time, and how long they ran.
function FocusCard({ blocks }) {
  const longest = blocks.reduce((m, b) => Math.max(m, b.end - b.start), 0)
  const spread = blockSpread(blocks)
  const max = Math.max(1, ...spread.map((x) => x.count))
  return (
    <section className="tm-card tm-list" aria-label="Focus blocks">
      <header className="tm-card-head">
        <h2 className="label">Focus blocks</h2>
      </header>
      <div className="tm-figs">
        <span>
          <span className="tm-fig">{blocks.length}</span>
          <span className="tm-sub">{blocks.length === 1 ? 'block' : 'blocks'}</span>
        </span>
        {longest > 0 && (
          <span>
            <span className="tm-fig">{duration(longest)}</span>
            <span className="tm-sub">longest</span>
          </span>
        )}
      </div>
      {blocks.length > 0 && (
        <ul className="tm-rows compact">
          {spread.map((x) => (
            <li key={x.label} className="tm-row">
              <span className="tm-row-name num">{x.label}</span>
              <span className="tm-track" aria-hidden="true">
                {x.count > 0 && <span className="tm-fill f" style={{ width: `${(x.count / max) * 100}%` }} />}
              </span>
              <span className="tm-row-val num">{x.count}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="tm-note">15 minutes or more of productive time, with breaks under 5 minutes</p>
    </section>
  )
}

// What happened at the gate: of your visits to blocked sites, how many turned back, took a pass or
// left in an emergency, and visits a day over a week or a month.
function GateCard({ gate, days }) {
  const { visits, back, passes, emergencies, wins, losses } = gate
  const rows = [
    ['Turned back', back],
    ['Took a pass', Math.max(passes - emergencies, 0)],
    ['Emergency exits', emergencies],
  ]
  const strict = emergencies >= 3 && emergencies / Math.max(visits, 1) >= 0.3
  const perDay = days?.map((d) => ({ key: d.key, visits: d.record?.gate?.visits ?? 0 }))
  return (
    <section className="tm-card tm-list" aria-label="At the gate">
      <header className="tm-card-head">
        <h2 className="label">At the gate</h2>
        <span className="muted small">
          <span className="num">{visits}</span> {visits === 1 ? 'visit' : 'visits'}
        </span>
      </header>
      {visits === 0 ? (
        <p className="tm-empty">No visits to blocked sites</p>
      ) : (
        <ul className="tm-rows compact">
          {rows.map(([name, n]) => (
            <li key={name} className="tm-row">
              <span className="tm-row-name">{name}</span>
              <span className="tm-track" aria-hidden="true">
                {n > 0 && <span className="tm-fill plain" style={{ width: `${(n / visits) * 100}%` }} />}
              </span>
              <span className="tm-row-val num">{n}</span>
            </li>
          ))}
        </ul>
      )}
      {perDay && visits > 0 && (
        <Columns
          small
          label="Visits each day"
          items={perDay.map((d) => ({
            key: d.key,
            name: longDay(d.key),
            short: perDay.length > 7 ? (parseKey(d.key).getDate() % 5 === 1 ? parseKey(d.key).getDate() : '') : parseKey(d.key).toLocaleDateString('en-GB', { weekday: 'narrow' }),
            value: d.visits,
            text: `${d.visits} ${d.visits === 1 ? 'visit' : 'visits'}`,
            rows: [{ name: 'Visits', value: d.visits }],
          }))}
        />
      )}
      {wins + losses > 0 && (
        <p className="tm-note">
          Boss fights: <span className="num">{wins}</span> won, <span className="num">{losses}</span> lost
        </p>
      )}
      {strict && <p className="tm-note">Lots of emergency exits. Your blocklist may be too strict.</p>}
    </section>
  )
}

// When in the day and which weekdays go best, once there are enough days to say.
function PatternsCard({ days, settings }) {
  const win = focusWindows(
    days.map((d) => d.record),
    settings,
  )
  const weekdays = weekdayAverages(days)
  const bestWeekday = weekdays.reduce((a, b) => (b.avg > a.avg ? b : a))
  const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

  return (
    <section className="tm-card tm-patterns" aria-label="Patterns">
      <div className="tm-pattern">
        <h2 className="label">When you focus</h2>
        {win.days < WINDOW_DAYS ? (
          <p className="tm-empty">
            Shows after {WINDOW_DAYS} tracked days. <span className="num">{win.days}</span> so far.
          </p>
        ) : (
          <>
            <p className="tm-say">{win.best ? `Most focused ${hh(win.best.from)}–${hh(win.best.to)}, ${pct(win.best.share)} of tracked time` : 'No clear window yet'}</p>
            <Columns
              label="Productive share of tracked time, by time of day"
              items={win.windows.map((w) => ({
                key: w.from,
                name: `${hh(w.from)}–${hh(w.to)}`,
                short: String(w.from).padStart(2, '0'),
                value: w.share,
                best: w === win.best,
                text: `${pct(w.share)} productive`,
                rows: [
                  { kind: 'f', name: 'Productive', value: pct(w.share) },
                  { name: 'Tracked', value: duration(w.tracked) },
                ],
              }))}
            />
            <p className="tm-note">Share of tracked time that was productive, over {win.days} days</p>
          </>
        )}
      </div>
      <div className="tm-pattern">
        <h2 className="label">By weekday</h2>
        {win.days < WEEKDAY_DAYS ? (
          <p className="tm-empty">
            Shows after {WEEKDAY_DAYS} tracked days. <span className="num">{win.days}</span> so far.
          </p>
        ) : (
          <>
            <p className="tm-say">{bestWeekday.avg > 0 ? `${NAMES[bestWeekday.weekday]}s go best, ${duration(bestWeekday.avg)} on average` : 'No clear day yet'}</p>
            <Columns
              label="Average productive time, by weekday"
              items={weekdays.map((w) => ({
                key: w.weekday,
                name: `${NAMES[w.weekday]}s`,
                short: NAMES[w.weekday].slice(0, 1),
                value: w.avg,
                best: w === bestWeekday && w.avg > 0,
                text: `${duration(w.avg)} on average`,
                rows: [
                  { kind: 'f', name: 'On average', value: duration(w.avg) },
                  { name: 'Days', value: w.n },
                ],
              }))}
            />
            <p className="tm-note">Average productive time on the days you tracked</p>
          </>
        )}
      </div>
    </section>
  )
}
