import { BarChart3, CalendarDays, Settings as Cog, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { longDate } from '../shared/dates.js'
import { hm } from '../shared/format.js'
import { greeting } from '../shared/ntp.js'
import { ritualDue } from '../shared/ritual.js'
import { nowAndNext } from '../shared/tasks.js'
import { lookVars, normalizeLook, wallpaperChoice } from '../shared/wallpaper.js'
import { go, useNow } from '../ui/hooks.js'
import '../ui/events.css'
import { CustomizePanel } from './Customize.jsx'
import { DayStats } from './DayStats.jsx'
import { DeadlineList, TopPriority } from './Deadlines.jsx'
import { PlanNudge, TallyDialog } from './Rituals.jsx'
import { Schedule } from './Schedule.jsx'
import { SearchBox } from './Search.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { useWallpaperSrc, Wallpaper } from './Wallpaper.jsx'
import './ntp.css'
import './wallpaper.css'

// The new tab: the search box first, like a browser's own, with today's focused and distracted
// time beside it. Under it, today as a calendar (tasks are added by clicking an hour), and beside
// that your top-priority deadlines counting down.
export function Home({ data }) {
  const now = useNow(1000)
  const [dialog, setDialog] = useState(null) // { task } to edit, { initial } to add
  const [customizing, setCustomizing] = useState(false)
  const [ritual, setRitual] = useState(null) // 'plan' | 'tally'
  const [preview, setPreview] = useState({}) // look changes while a slider is being dragged
  const search = useRef(null)
  const { settings, tasks, focus, today, ntp } = data
  const closeCustomize = useCallback(() => {
    setCustomizing(false)
    setPreview({})
  }, [])
  const previewLook = useCallback((patch) => setPreview((p) => (patch ? { ...p, ...patch } : {})), [])
  const closeRitual = useCallback(() => setRitual(null), [])
  const busy = Boolean(dialog || customizing || ritual)
  const due = ritualDue({ ritual: data.ritual, settings, tasks, now, today })
  const { now: current } = nowAndNext(tasks, focus, today)
  const choice = wallpaperChoice(ntp.wallpaper)
  const wall = useWallpaperSrc(choice, ntp.uploadedAt)
  const walled = choice !== 'none' && !wall.missing
  const look = { ...normalizeLook(ntp), ...preview }

  const add = (initial = {}) => setDialog({ initial })
  const side = ntp.sites || ntp.deadlines
  const edit = (task) => setDialog({ task })

  useEffect(() => {
    document.title = 'New Tab'
    if (location.hash.includes('add=1')) setDialog({ initial: {} })
    if (location.hash.includes('tally=1')) setRitual('tally')
    if (location.hash.includes('=1')) history.replaceState(null, '', '#/')
  }, [])

  // The morning plan and the evening tally ask for you once each, when their time comes.
  useEffect(() => {
    if (busy) return
    if (due.tally) setRitual('tally')
    else if (due.plan) setRitual('plan')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due.tally, due.plan])

  // Typing anywhere on the page goes into the search box, as on Chrome's own new tab.
  useEffect(() => {
    const onKey = (e) => {
      if (busy) return
      if (e.target.closest('input, textarea, [contenteditable]')) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === '/' || (e.key.length === 1 && e.key !== ' ')) {
        if (e.key === '/') e.preventDefault()
        search.current?.focus()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [busy])

  return (
    <div
      className={`shell ntp${walled ? ' walled' : ''}${walled && look.bend ? ' bend' : ''}`}
      style={walled ? lookVars(look) : undefined}
    >
      {walled && <Wallpaper src={wall.src} />}
      <header className="top">
        <span className="top-date muted">{longDate(now)}</span>
        <nav className="top-nav">
          <a className="icon-btn" href="#/plan" title="Plan your day" aria-label="Plan your day">
            <CalendarDays size={16} strokeWidth={1.5} />
          </a>
          <a className="icon-btn" href="#/time" title="Time" aria-label="Time">
            <BarChart3 size={16} strokeWidth={1.5} />
          </a>
          <button className="icon-btn" title="Customize" aria-label="Customize new tab" onClick={() => setCustomizing(true)}>
            <SlidersHorizontal size={16} strokeWidth={1.5} />
          </button>
          <a className="icon-btn" href="#/settings" title="Settings" aria-label="Settings">
            <Cog size={16} strokeWidth={1.5} />
          </a>
        </nav>
      </header>

      {ntp.header === 'greeting' && <h1 className="ntp-hello">{greeting(now)}</h1>}
      {ntp.header === 'clock' && <h1 className="ntp-hello ntp-clock num">{hm(now)}</h1>}
      {ntp.header === 'none' && <h1 className="sr-only">New tab</h1>}

      <main className={`ntp-grid ${side ? '' : 'solo'}`}>
        <div className="ntp-search">
          <SearchBox ref={search} data={data} onCustomize={() => setCustomizing(true)} />
        </div>
        {ntp.sites && <DayStats data={data} now={now} current={current} />}
        {ntp.plan && <Schedule data={data} now={now} current={current} onAdd={add} onEdit={edit} />}
        {ntp.deadlines && (
          <aside className="ntp-side" aria-label="Deadlines">
            <TopPriority data={data} now={now} onEdit={edit} onTally={() => setRitual('tally')} />
            <DeadlineList data={data} onEdit={edit} />
          </aside>
        )}
      </main>

      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={tasks} today={today} focusId={focus?.taskId} onClose={() => setDialog(null)} />}
      {customizing && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closeCustomize} onPreview={previewLook} />}
      {ritual === 'plan' && <PlanNudge data={data} onPlan={() => go('/plan')} onClose={closeRitual} />}
      {ritual === 'tally' && <TallyDialog data={data} onClose={closeRitual} />}
    </div>
  )
}
