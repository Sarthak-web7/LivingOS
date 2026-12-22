import { ArrowUpRight, BarChart3, CalendarDays, ChevronDown, CircleHelp, Pause, Play, Plus, Settings as Cog, Square } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { addDays, daysUntil, longDate, parseKey } from '../shared/dates.js'
import { clock, duration, estimate } from '../shared/format.js'
import { limitLeftSec } from '../shared/gateFlow.js'
import { lockedNow } from '../shared/lock.js'
import { blockOf, DAY_MIN, DEFAULT_BLOCK, minLabel, SNAP, suggestStart } from '../shared/plan.js'
import { pageRow, reminders, withoutSite, withSite } from '../shared/popup.js'
import { reviewTasks } from '../shared/review.js'
import { saveSettings } from '../shared/settings.js'
import { hostOf, matchDomain, siteName, siteNames } from '../shared/sites.js'
import { distractedSeconds, liveDay, productiveSeconds, send } from '../shared/store.js'
import { addTask, parseQuickAdd, removeTask, todayTasks, updateTasks } from '../shared/tasks.js'
import { siteDomain } from '../shared/tasksites.js'
import { dayText } from '../ui/DatePicker.jsx'
import { Favicon } from '../ui/Favicon.jsx'
import { useData, useNow } from '../ui/hooks.js'
import { Tips } from '../ui/Tips.jsx'

// Over a page this runs in a frame (public/panel.js), which only the page's script can size and close.
const over = window.parent !== window
const tell = (msg) => window.parent.postMessage(msg, '*')
const shut = () => (over ? tell({ livingos: 'close' }) : close())

const openUrl = async (url) => {
  await chrome.tabs.create({ url })
  shut()
}
const open = (route = '/') => openUrl(chrome.runtime.getURL(`newtab.html#${route}`))

// The tab the popup was opened over: undefined until known, then { id, url }.
function useTab() {
  const [tab, setTab] = useState()
  useEffect(() => {
    const read = () => chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => setTab({ id: t?.id, url: t?.url ?? '' }))
    read()
    chrome.tabs.onUpdated.addListener(read)
    return () => chrome.tabs.onUpdated.removeListener(read)
  }, [])
  return tab
}

// The counting's state. Read here and not in useData: it changes on every tick, and only this page wants it.
function useTrack() {
  const [track, setTrack] = useState(null)
  useEffect(() => {
    chrome.storage.local.get('track').then((r) => setTrack(r.track ?? null))
    const onChanged = (changes, area) => area === 'local' && 'track' in changes && setTrack(changes.track.newValue ?? null)
    chrome.storage.onChanged.addListener(onChanged)
    return () => chrome.storage.onChanged.removeListener(onChanged)
  }, [])
  return track
}

export function Popup() {
  const data = useData()
  const tab = useTab()
  const track = useTrack()
  const ready = Boolean(data) && tab !== undefined

  useLayoutEffect(() => {
    if (!over || !ready) return
    const box = document.querySelector('.popup')
    const size = () => tell({ livingos: 'size', height: box.offsetHeight })
    const watch = new ResizeObserver(size)
    watch.observe(box)
    const onKey = (e) => e.key === 'Escape' && shut()
    addEventListener('keydown', onKey)
    return () => {
      watch.disconnect()
      removeEventListener('keydown', onKey)
    }
  }, [ready])

  if (!ready) return null
  return (
    <>
      <Panel data={data} tab={tab} track={track} />
      <Tips />
    </>
  )
}

function Panel({ data, tab, track }) {
  const now = useNow(1000)
  const [picking, setPicking] = useState(false) // the page's list is open: it takes the reminders' place
  const d = new Date(now)
  const s = { ...data, url: tab.url, track, now, nowMin: d.getHours() * 60 + d.getMinutes() }

  if (!data.settings.setupDone) {
    return (
      <div className="popup">
        <section className="p-card p-setup">
          <p className="p-title">Finish setting up</p>
          <button className="p-btn main" onClick={() => open('/setup')}>Open setup</button>
        </section>
      </div>
    )
  }

  const row = pageRow(s)
  return (
    <div className="popup">
      <header className="p-top">
        <button className="p-home" onClick={() => open()} data-tip="Open LivingOS">
          {longDate(now)}
        </button>
        <nav className="p-nav">
          <button className="icon-btn" data-tip="Plan your day" aria-label="Plan your day" onClick={() => open('/plan')}>
            <CalendarDays size={16} strokeWidth={1.5} />
          </button>
          <button className="icon-btn" data-tip="Time" aria-label="Time" onClick={() => open('/time')}>
            <BarChart3 size={16} strokeWidth={1.5} />
          </button>
          <button className="icon-btn" data-tip="Settings" aria-label="Settings" onClick={() => open('/settings')}>
            <Cog size={16} strokeWidth={1.5} />
          </button>
        </nav>
      </header>
      {!picking && <Ask data={data} />}
      <Overlay tab={tab} />
      {!picking && <UpNext s={s} />}
      {row && <Page key={row.domain} row={row} s={s} onPicking={setPicking} />}
      <Today s={s} skipPass={row?.kind === 'pass' ? row.domain : null} />
      <AddTask s={s} />
    </div>
  )
}

// What's waiting for an answer: "Done with X?", then the evening review.
function Ask({ data }) {
  const { doneAsk, tasks, inbox, today } = data
  const done = doneAsk?.open && tasks.find((t) => t.id === doneAsk.open.taskId && !t.done)
  if (done) {
    const answer = (choice) => () => send('island:act', { action: 'answer', id: `done:${done.id}`, choice })
    return (
      <section className="p-card p-ask">
        <p>Done with <b>{done.title}</b>?</p>
        <button className="p-chip light" onClick={answer('yes')}>Done</button>
        <button className="p-chip" onClick={answer('no')}>Not yet</button>
      </section>
    )
  }
  const left = reviewTasks(tasks, today).length
  if (!left || !inbox.items.some((i) => i.kind === 'review' && i.day === today && i.open)) return null
  return (
    <section className="p-card p-ask">
      <p>Day's ending. <b>{left} open</b></p>
      <button className="p-chip light" onClick={() => open('/?review=1')}>Review</button>
    </section>
  )
}

// Shows only when × hid the island (the overlay) in this tab, with a way to bring it back.
function Overlay({ tab }) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let stale = false
    send('overlay:hidden', { tabId: tab.id, url: tab.url }).then((r) => !stale && setHidden(Boolean(r?.hidden))).catch(() => {})
    return () => {
      stale = true
    }
  }, [tab.id, tab.url])
  if (!hidden) return null

  async function show() {
    setHidden(false)
    await send('overlay:show', { tabId: tab.id })
  }
  return (
    <section className="p-card p-ask">
      <p>Overlay hidden here</p>
      <button className="p-chip" data-tip="Bring back the counter in the corner of this page" onClick={show}>Show overlay</button>
    </section>
  )
}

// Reminders: today's next three tasks and when they are. The timer is one small button on each.
function UpNext({ s }) {
  const { rows, more, missed, planned } = reminders(s)
  const rest = [missed && `${missed} missed`, more && `${more} more`].filter(Boolean).join(', ')
  return (
    <section className="p-card p-next">
      <div className="p-head">
        <span>{rows.length ? 'Up next' : missed ? 'Nothing else today' : planned ? 'All done for today' : 'Nothing planned today'}</span>
        {rest && <button className="p-more num" data-tip="See the whole day" onClick={() => open('/plan')}>{rest}</button>}
        {!planned && !rows.length && <button className="p-chip" onClick={() => open('/plan')}>Plan your day</button>}
      </div>
      {rows.length > 0 && (
        <ul className="p-list">
          {rows.map((r) => <Reminder key={r.task.id} row={r} />)}
        </ul>
      )}
    </section>
  )
}

function Reminder({ row }) {
  const { task, at, when, timer, seconds, openUrl: site } = row
  return (
    <li className="p-rem" style={{ '--c': colorHex(task.color) ?? undefined }}>
      <span className="p-dot" />
      <div className="p-site">
        <span className="p-host">{task.title}</span>
        {at && <span className="p-dim num">{at}</span>}
      </div>
      {timer ? <span className={`p-when num ${timer === 'on' ? 'amber-c' : ''}`}>{clock(seconds)}</span> : <span className="p-when num">{when}</span>}
      <div className="p-minis">
        {site && !timer && (
          <button className="p-mini" data-tip={`Open ${siteDomain(site.slice(8))}`} aria-label={`Open the site for ${task.title}`} onClick={() => openUrl(site)}>
            <ArrowUpRight size={15} strokeWidth={1.75} />
          </button>
        )}
        {timer ? (
          <>
            <button className="p-mini" data-tip={timer === 'on' ? 'Pause the timer' : 'Resume the timer'} aria-label={timer === 'on' ? 'Pause the timer' : 'Resume the timer'} onClick={() => send(timer === 'on' ? 'timer:pause' : 'timer:resume')}>
              {timer === 'on' ? <Pause {...solid} /> : <Play {...solid} />}
            </button>
            <button className="p-mini" data-tip="Stop the timer" aria-label="Stop the timer" onClick={() => send('timer:stop')}>
              <Square {...solid} size={10} />
            </button>
          </>
        ) : (
          <button className="p-mini" data-tip="Start the timer" aria-label={`Start the timer for ${task.title}`} onClick={() => send('timer:start', { taskId: task.id })}>
            <Play {...solid} />
          </button>
        )}
      </div>
    </li>
  )
}
const solid = { size: 12, strokeWidth: 0, fill: 'currentColor', 'aria-hidden': true }

function pageText(row, now) {
  if (row.kind === 'pass') return `${row.forTask ? `For ${row.forTask}, ` : ''}${clock((row.end - now) / 1000)} left`
  if (row.kind === 'limit') return row.leftSec > 0 ? `${duration(row.leftSec)} left today` : 'Limit reached'
  if (row.kind === 'task') return row.paused ? 'Counting paused' : `Counts for ${row.title}`
  return 'Not counting'
}

const PICK_TIPS = {
  visit: "Watch for a task. Only videos that fit it play, and it doesn't use your limit",
  count: 'Count time on this site for one of your tasks',
  limit: 'Put this site on your daily limit',
}

// The page you're on: what it counts as, and a list to change that. Counting it for a task adds the
// site to the task; "Distracting" puts it on the daily limit, which can only be undone from tomorrow,
// so it asks first.
function Page({ row, s, onPicking }) {
  const [list, setList] = useState(null) // null | 'open' | 'confirm'
  const [did, setDid] = useState(null) // { taskId } just counted, for Undo
  const [error, setError] = useState('')
  const name = siteName(row.domain)
  const tasks = todayTasks(s.tasks, s.today).filter((t) => !t.done)
  const visit = row.can === 'visit'
  const picking = Boolean(row.can && list)
  useEffect(() => {
    onPicking(picking)
    return () => onPicking(false)
  }, [picking, onPicking])

  async function pick(task) {
    setList(null)
    setError('')
    if (visit) {
      const r = await send('visit:start', { url: s.url, taskId: task.id })
      if (r?.ok === false) setError(r.reason === 'locked' ? 'Locked right now' : "Couldn't start it")
      return
    }
    await updateTasks((all) => withSite(all, task.id, row.domain))
    setDid({ taskId: task.id })
  }
  async function undo() {
    await updateTasks((all) => withoutSite(all, did.taskId, row.domain))
    setDid(null)
  }
  async function limit() {
    const base = s.pending?.settings ?? s.settings // keep a change that's waiting for tomorrow
    await saveSettings({ ...base, sites: [...base.sites, row.domain] })
    setList(null)
  }

  const shutsNow = limitLeftSec(s.settings.budgetMin, distractedSeconds(s.day)) <= 0
  return (
    <section className="p-card p-page">
      <div className="p-pagerow">
        <Favicon domain={row.domain} size={20} />
        <div className="p-site">
          <span className="p-host">{name}</span>
          <span className={`p-dim num ${row.kind === 'limit' && row.leftSec < 600 ? 'rose-c' : ''}`}>{error || pageText(row, s.now)}</span>
        </div>
        {row.kind === 'task' && (
          <button
            className="p-mini"
            data-tip={row.paused ? 'Count this page again' : 'Pause counting'}
            aria-label={row.paused ? 'Count this page again' : 'Pause counting'}
            onClick={() => send('island:act', { action: row.paused ? 'resume' : 'pause' })}
          >
            {row.paused ? <Play {...solid} /> : <Pause {...solid} />}
          </button>
        )}
        {row.kind === 'pass' && <button className="p-chip" data-tip="End this pass now" onClick={() => send('pass:end', { domain: row.domain })}>End</button>}
        {did && row.kind === 'task' && <button className="p-chip" onClick={undo}>Undo</button>}
        {row.can && (!visit || tasks.length > 0) && (
          <button className="p-chip" aria-expanded={Boolean(list)} data-tip={PICK_TIPS[visit ? 'visit' : tasks.length ? 'count' : 'limit']} onClick={() => setList(list ? null : tasks.length ? 'open' : 'confirm')}>
            {visit ? 'Watch for' : tasks.length ? 'Count for' : 'Distracting'} <ChevronDown size={13} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
      {row.can && list === 'open' && (
        <div className="p-pick">
          <ul className="p-list">
            {tasks.map((t) => (
              <li key={t.id}>
                <button className="p-task" style={{ '--c': colorHex(t.color) ?? undefined }} onClick={() => pick(t)}>
                  <span className="p-dot" />
                  <span className="p-name">{t.title}</span>
                </button>
              </li>
            ))}
          </ul>
          {!visit && (
            <button className="p-task rose" onClick={() => setList('confirm')}>
              <span className="p-dot" />
              <span className="p-name">It's distracting</span>
            </button>
          )}
        </div>
      )}
      {row.can && list === 'confirm' && (
        <div className="p-confirm">
          <p>
            Add {name} to your daily limit? {shutsNow ? "Today's is used, so it closes now. " : ''}You can take it off from tomorrow.
          </p>
          <div className="p-acts">
            <button className="p-chip light" onClick={limit}>Add it</button>
            <button className="p-chip" onClick={() => setList(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  )
}

// Today's two numbers, as on the new tab: productive time, and what's left of the daily limit.
function Today({ s, skipPass }) {
  const { settings, day, timer, passes, tasks, today, now, nowMin } = s
  const used = distractedSeconds(day)
  const left = limitLeftSec(settings.budgetMin, used)
  const share = settings.budgetMin ? Math.min(used / (settings.budgetMin * 60), 1) : 1
  const lock = lockedNow(tasks, today, nowMin)
  const limitTip = settings.sites.length ? `Time left on ${siteNames(settings.sites)} today, before they shut` : 'No sites on your daily limit yet'
  const live = Object.entries(passes).filter(([domain, p]) => p.end > now && domain !== skipPass)
  return (
    <section className="p-card p-today">
      <div className="p-stats">
        <button className="p-stat" data-tip="Time spent on your tasks today" onClick={() => open('/time')}>
          <span className="p-num num focus-c">{duration(productiveSeconds(liveDay(day, timer, now)))}</span>
          <span className="p-dim">Productive</span>
        </button>
        <button className="p-stat" data-tip={lock ? `${lock.title} has Lock my sites on, so they're shut until it ends` : limitTip} onClick={() => open('/time')}>
          <span className={`p-num num ${share >= 0.5 ? 'rose-c' : ''}`}>{lock ? 'Locked' : duration(left)}</span>
          <span className="p-dim num">{lock ? `until ${minLabel(blockOf(lock).end)}` : `left of ${duration(settings.budgetMin * 60)} limit`}</span>
          <span className="p-meter rose" aria-hidden="true">
            <span style={{ width: `${share * 100}%` }} />
          </span>
        </button>
      </div>
      {live.map(([domain, p]) => (
        <div className="p-pass" key={domain}>
          <Favicon domain={domain} size={16} />
          <span className="p-name">{siteName(domain)} pass</span>
          <span className="num p-dim">{clock((p.end - now) / 1000)}</span>
          <button className="p-chip" data-tip="End this pass now" onClick={() => send('pass:end', { domain })}>End</button>
        </div>
      ))}
    </section>
  )
}

const dayWord = (key, today) => {
  const n = daysUntil(key, today)
  if (n === 0) return 'today '
  return n === 1 ? 'tomorrow ' : `${parseKey(key).toLocaleDateString('en-GB', { weekday: 'long' })} `
}

const FORMAT_TIP = 'The task, a comma, then any of: 3pm or 3-4pm, 45m, tomorrow, due fri, p1, a site like coursera.org'
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240]
const TIMES = Array.from({ length: DAY_MIN / SNAP }, (_, i) => minLabel(i * SNAP))
const withValue = (list, value, order) => (list.includes(value) ? list : [...list, value].sort(order))

// One line to add a task ('Essay, 3pm, 45m, tomorrow'), ready to type in: the shortcut opens the popup for
// this. Under it, what the line says so far: the day, the start (the first free time until you say one) and
// how long, each a menu too, and the page you're on as the task's site. A menu wins over the words.
function AddTask({ s }) {
  const { today, tasks, settings, nowMin, url } = s
  const [text, setText] = useState('')
  const [picked, setPicked] = useState({}) // { day, start, estimate, page }
  const [added, setAdded] = useState(null)
  const input = useRef(null)
  const saving = useRef(false)
  const { fields, tokens } = parseQuickAdd(text, today, { gated: settings.sites })
  const value = (k) => picked[k] ?? fields[k] ?? null
  const pick = (k, v) => setPicked((p) => ({ ...p, [k]: v }))
  const day = value('day') ?? today
  const length = value('estimate')
  const said = value('start')
  const start = said ?? minLabel(suggestStart(tasks, day, length, { today, nowMin, dayStart: settings.dayStart }))
  const host = hostOf(url)
  const page = host && !fields.sites && !matchDomain(host, settings.sites) ? host : null
  const extra = tokens.filter((t) => !['day', 'start', 'estimate'].includes(t.kind))
  useEffect(() => {
    const el = input.current
    el.focus({ preventScroll: true })
    // Over a page the frame gets the keyboard after this ran, and a field focused before that has no
    // caret and takes no letters: focus it again once, when the frame has it.
    const again = () => {
      el.blur()
      el.focus({ preventScroll: true })
    }
    addEventListener('focus', again, { once: true })
    return () => removeEventListener('focus', again)
  }, [])

  function type(line) {
    setText(line)
    if (!line.trim()) setPicked({})
  }
  async function submit(e) {
    e.preventDefault()
    if (!fields.title || saving.current) return
    saving.current = true
    try {
      setAdded(await addTask({ ...fields, day, start, estimate: length, sites: page && picked.page ? [page] : (fields.sites ?? []) }))
      setText('')
      setPicked({})
    } finally {
      saving.current = false
    }
  }
  async function undo() {
    await removeTask(added.id)
    setAdded(null)
    input.current?.focus()
  }

  return (
    <form className="p-card p-add" onSubmit={submit}>
      <div className="p-field">
        <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
        <input ref={input} value={text} placeholder="Add a task, 3pm, 45m, tomorrow" aria-label="New task" onChange={(e) => type(e.target.value)} />
        {text ? (
          fields.title && <button className="p-chip light">Add</button>
        ) : (
          <span className="p-help" data-tip={FORMAT_TIP}><CircleHelp size={15} strokeWidth={1.6} aria-hidden="true" /></span>
        )}
      </div>
      {fields.title && (
        <div className="p-tokens">
          <select className="p-pill" aria-label="Day" data-tip="Which day" value={day} onChange={(e) => pick('day', e.target.value)}>
            {withValue(Array.from({ length: 7 }, (_, i) => addDays(today, i)), day).map((k) => <option key={k} value={k}>{dayText(k, today)}</option>)}
          </select>
          <select className={`p-pill num ${said ? '' : 'auto'}`} aria-label="Start" data-tip={said ? 'When it starts' : 'The first free time. Pick another, or type 3pm'} value={start} onChange={(e) => pick('start', e.target.value)}>
            {withValue(TIMES, start).map((t) => <option key={t}>{t}</option>)}
          </select>
          <select className={`p-pill num ${length ? '' : 'auto'}`} aria-label="How long" data-tip="How long it takes" value={length ?? DEFAULT_BLOCK} onChange={(e) => pick('estimate', Number(e.target.value))}>
            {withValue(LENGTHS, length ?? DEFAULT_BLOCK, (a, b) => a - b).map((m) => <option key={m} value={m}>{estimate(m)}</option>)}
          </select>
          {page && (
            <button type="button" className="p-pill p-here" aria-pressed={Boolean(picked.page)} data-tip={picked.page ? `Time on ${page} will count for this task` : `Add ${page} to the task, so time there counts for it`} onClick={() => pick('page', !picked.page)}>
              <Favicon domain={page} size={14} />
              <span className="p-name">{siteName(page)}</span>
            </button>
          )}
          {extra.map((t) => <span key={t.kind} className="p-token num">{t.kind === 'site' ? t.value : t.label}</span>)}
        </div>
      )}
      {added && !text && (
        <p className="p-added" role="status">
          <span className="p-name">Added for {dayWord(added.day, today)}{added.start}</span>
          <button type="button" className="p-chip" onClick={undo}>Undo</button>
        </p>
      )}
    </form>
  )
}
