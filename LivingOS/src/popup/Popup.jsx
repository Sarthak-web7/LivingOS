import { ArrowUpRight, BarChart3, CalendarDays, ChevronDown, Pause, Play, Plus, Settings as Cog, Square } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { daysUntil, longDate, parseKey } from '../shared/dates.js'
import { clock, duration } from '../shared/format.js'
import { limitLeftSec } from '../shared/gateFlow.js'
import { lockedNow } from '../shared/lock.js'
import { blockOf, minLabel } from '../shared/plan.js'
import { nowCard, pageRow, withoutSite, withSite } from '../shared/popup.js'
import { reviewTasks } from '../shared/review.js'
import { saveSettings } from '../shared/settings.js'
import { siteName } from '../shared/sites.js'
import { distractedSeconds, liveDay, productiveSeconds, send } from '../shared/store.js'
import { addTask, parseQuickAdd, removeTask, todayTasks, updateTasks } from '../shared/tasks.js'
import { Favicon } from '../ui/Favicon.jsx'
import { useData, useNow } from '../ui/hooks.js'

// Over a page this runs in a frame (public/panel.js), which only the page's script can size and close.
const over = window.parent !== window
const tell = (msg) => window.parent.postMessage(msg, '*')
const shut = () => (over ? tell({ livingos: 'close' }) : close())

const openUrl = async (url) => {
  await chrome.tabs.create({ url })
  shut()
}
const open = (route = '/') => openUrl(chrome.runtime.getURL(`newtab.html#${route}`))

// The tab the popup was opened over: undefined until known, then its URL.
function useTabUrl() {
  const [url, setUrl] = useState()
  useEffect(() => {
    const read = () => chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => setUrl(tab?.url ?? ''))
    read()
    chrome.tabs.onUpdated.addListener(read)
    return () => chrome.tabs.onUpdated.removeListener(read)
  }, [])
  return url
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
  const url = useTabUrl()
  const track = useTrack()
  const ready = Boolean(data) && url !== undefined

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
  return <Panel data={data} url={url} track={track} />
}

function Panel({ data, url, track }) {
  const now = useNow(1000)
  const [picking, setPicking] = useState(false) // the page's list is open: it takes the task list's place
  const d = new Date(now)
  const s = { ...data, url, track, now, nowMin: d.getHours() * 60 + d.getMinutes() }

  if (!data.settings.setupDone) {
    return (
      <div className="popup">
        <section className="p-card p-now">
          <p className="p-title">Finish setting up</p>
          <button className="p-btn main" onClick={() => open('/setup')}>Open setup</button>
        </section>
      </div>
    )
  }

  const card = nowCard(s)
  const row = pageRow(s)
  return (
    <div className="popup">
      <header className="p-top">
        <button className="p-home" onClick={() => open()} title="Open LivingOS">
          {longDate(now)}
        </button>
        <nav className="p-nav">
          <button className="icon-btn" title="Plan your day" aria-label="Plan your day" onClick={() => open('/plan')}>
            <CalendarDays size={16} strokeWidth={1.5} />
          </button>
          <button className="icon-btn" title="Time" aria-label="Time" onClick={() => open('/time')}>
            <BarChart3 size={16} strokeWidth={1.5} />
          </button>
          <button className="icon-btn" title="Settings" aria-label="Settings" onClick={() => open('/settings')}>
            <Cog size={16} strokeWidth={1.5} />
          </button>
        </nav>
      </header>
      {!picking && <Ask data={data} />}
      <Now card={card} s={s} />
      {row && <Page key={row.domain} row={row} s={s} onPicking={setPicking} />}
      <Today s={s} skipPass={row?.kind === 'pass' ? row.domain : null} />
      {!picking && <Upcoming s={s} currentId={card?.task.id} />}
      <AddTask today={data.today} />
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

const MODES = { timer: 'Timer', 'timer-paused': 'Timer paused', counting: 'Counting', paused: 'Paused', now: 'Now', next: 'Next', missed: 'Earlier today' }

// The task on now, its time today against the plan, and the one thing to do about it.
function Now({ card, s }) {
  if (!card) {
    const any = todayTasks(s.tasks, s.today).length > 0
    return (
      <section className="p-card p-now">
        <p className="p-title">{any ? 'All done for today' : 'Nothing planned today'}</p>
        {!any && <button className="p-btn main" onClick={() => open('/plan')}>Plan your day</button>}
      </section>
    )
  }
  const { task, mode, seconds, planned, share, time, openUrl: site } = card
  const live = mode === 'timer' || mode === 'counting'
  const timed = mode === 'timer' || mode === 'timer-paused'
  const start = () => send('timer:start', { taskId: task.id })
  return (
    <section className="p-card p-now" style={{ '--c': colorHex(task.color) ?? 'var(--daylight)' }}>
      <div className="p-line">
        <span className={`p-state ${live ? 'live' : ''}`}>{MODES[mode]}</span>
        <span className="num p-dim">{time}</span>
      </div>
      <h1 className="p-title">{task.title}</h1>
      <p className="p-clock">
        <span className="num">{timed ? clock(seconds) : duration(seconds)}</span>
        {planned > 0 && <span className="p-dim num">of {duration(planned)}</span>}
      </p>
      {planned > 0 && (
        <div className="p-meter" aria-hidden="true">
          <span style={{ width: `${share * 100}%` }} />
        </div>
      )}
      <div className="p-acts">
        {timed && (
          <>
            <button className="p-btn main" onClick={() => send(mode === 'timer' ? 'timer:pause' : 'timer:resume')}>
              {mode === 'timer' ? <Pause {...solid} /> : <Play {...solid} />} {mode === 'timer' ? 'Pause' : 'Resume'}
            </button>
            <button className="p-btn" onClick={() => send('timer:stop')}>
              <Square {...solid} size={10} /> Stop
            </button>
          </>
        )}
        {(mode === 'counting' || mode === 'paused') && (
          <button className="p-btn main" onClick={() => send('island:act', { action: mode === 'paused' ? 'resume' : 'pause' })}>
            {mode === 'paused' ? <Play {...solid} /> : <Pause {...solid} />} {mode === 'paused' ? 'Resume' : 'Pause'}
          </button>
        )}
        {!timed && mode !== 'counting' && mode !== 'paused' && (
          <>
            {site && (
              <button className="p-btn main" onClick={() => openUrl(site)}>
                Open site <ArrowUpRight size={14} strokeWidth={1.75} />
              </button>
            )}
            <button className={`p-btn ${site ? '' : 'main'}`} onClick={start}>
              <Play {...solid} /> Start timer
            </button>
          </>
        )}
      </div>
    </section>
  )
}
const solid = { size: 11, strokeWidth: 0, fill: 'currentColor', 'aria-hidden': true }

function pageText(row, now) {
  if (row.kind === 'pass') return `${row.forTask ? `For ${row.forTask}, ` : ''}${clock((row.end - now) / 1000)} left`
  if (row.kind === 'limit') return row.leftSec > 0 ? `${duration(row.leftSec)} left today` : 'Limit reached'
  if (row.kind === 'task') return row.paused ? 'Counting paused' : `Counts for ${row.title}`
  return 'Not counting'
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
        {row.kind === 'pass' && <button className="p-chip" onClick={() => send('pass:end', { domain: row.domain })}>End</button>}
        {did && row.kind === 'task' && <button className="p-chip" onClick={undo}>Undo</button>}
        {row.can && (!visit || tasks.length > 0) && (
          <button className="p-chip" aria-expanded={Boolean(list)} onClick={() => setList(list ? null : tasks.length ? 'open' : 'confirm')}>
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
  const live = Object.entries(passes).filter(([domain, p]) => p.end > now && domain !== skipPass)
  return (
    <section className="p-card p-today">
      <div className="p-stats">
        <button className="p-stat" onClick={() => open('/time')}>
          <span className="p-num num focus-c">{duration(productiveSeconds(liveDay(day, timer, now)))}</span>
          <span className="p-dim">Productive</span>
        </button>
        <button className="p-stat" onClick={() => open('/time')}>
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
          <button className="p-chip" onClick={() => send('pass:end', { domain })}>End</button>
        </div>
      ))}
    </section>
  )
}

// The rest of today's open tasks; the list scrolls when they don't all fit. A press starts the timer on one (and switches it from another).
function Upcoming({ s, currentId }) {
  const rest = todayTasks(s.tasks, s.today).filter((t) => !t.done && t.id !== currentId)
  if (!rest.length) return null
  return (
    <section className="p-card p-next">
      <ul className="p-list">
        {rest.map((t) => (
          <li key={t.id}>
            <button className="p-task" style={{ '--c': colorHex(t.color) ?? undefined }} aria-label={`Start the timer for ${t.title}`} title="Start timer" onClick={() => send('timer:start', { taskId: t.id })}>
              <span className="p-dot" />
              <span className="p-name">{t.title}</span>
              <span className="p-at num">{t.start}</span>
              <Play className="p-go" {...solid} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const dayWord = (key, today) => {
  const n = daysUntil(key, today)
  if (n === 0) return 'today '
  return n === 1 ? 'tomorrow ' : `${parseKey(key).toLocaleDateString('en-GB', { weekday: 'long' })} `
}

// One line to add a task ('Essay 45m tomorrow'), ready to type in: the shortcut opens the popup for this.
function AddTask({ today }) {
  const [text, setText] = useState('')
  const [added, setAdded] = useState(null)
  const input = useRef(null)
  const saving = useRef(false)
  const { fields, tokens } = parseQuickAdd(text, today)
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

  async function submit(e) {
    e.preventDefault()
    if (!fields.title || saving.current) return
    saving.current = true
    try {
      setAdded(await addTask(fields))
      setText('')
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
        <input ref={input} value={text} placeholder="Add a task, 45m tomorrow" aria-label="New task" onChange={(e) => setText(e.target.value)} />
        {fields.title && <button className="p-chip light">Add</button>}
      </div>
      {tokens.length > 0 && (
        <div className="p-tokens">
          {tokens.map((t) => <span key={t.kind} className="p-token num">{t.label}</span>)}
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
