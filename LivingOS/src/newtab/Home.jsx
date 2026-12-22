import { useCallback, useEffect, useRef, useState } from 'react'
import { longDate } from '../shared/dates.js'
import { hm } from '../shared/format.js'
import { ritualDue } from '../shared/ritual.js'
import { nowAndNext } from '../shared/tasks.js'
import { go, useNow } from '../ui/hooks.js'
import '../ui/events.css'
import { BookmarksBar } from './BookmarksBar.jsx'
import { CustomizePanel } from './Customize.jsx'
import { DayStats } from './DayStats.jsx'
import { DeadlineList, TopPriority } from './Deadlines.jsx'
import { Greeting } from './Greeting.jsx'
import { ReviewDialog } from './Review.jsx'
import { PlanNudge, TallyDialog } from './Rituals.jsx'
import { Schedule } from './Schedule.jsx'
import { SearchBox } from './Search.jsx'
import { SettingsPanel } from './Settings.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { TopNav } from './TopNav.jsx'
import { GlassDefs, useWallpaper } from './Wallpaper.jsx'
import './ntp.css'
import './wallpaper.css'

// The new tab: the search box first, like a browser's own, with today's productive and distracted
// time beside it. Under it, today as a calendar (tasks are added by clicking an hour), and beside
// that your top-priority deadlines counting down.
export function Home({ data, settingsOpen = false }) {
  const now = useNow(1000)
  const [dialog, setDialog] = useState(null) // { task } to edit, { initial } to add
  const [customizing, setCustomizing] = useState(false)
  const [ritual, setRitual] = useState(null) // 'plan' | 'tally' | 'review'
  const [preview, setPreview] = useState({}) // look changes while a slider is being dragged
  const [bmBusy, setBmBusy] = useState(false) // a bookmarks dropdown, menu or dialog is open
  const search = useRef(null)
  const { settings, tasks, timer, today, ntp } = data
  const closeCustomize = useCallback(() => {
    setCustomizing(false)
    setPreview({})
  }, [])
  // One panel at a time: Customize doesn't open over Settings, and closes when Settings opens.
  const openCustomize = () => !settingsOpen && setCustomizing(true)
  useEffect(() => {
    if (settingsOpen) closeCustomize()
  }, [settingsOpen, closeCustomize])
  const previewLook = useCallback((patch) => setPreview((p) => (patch ? { ...p, ...patch } : {})), [])
  const closeRitual = useCallback(() => setRitual(null), [])
  const busy = Boolean(dialog || customizing || settingsOpen || ritual || (ntp.bookmarks && bmBusy))
  const due = ritualDue({ ritual: data.ritual, settings, tasks, now, today })
  // The evening review asks for you once, when the worker opens it (30 minutes before the day ends).
  const reviewDue = data.ritual.reviewSeen !== today && data.inbox.items.some((i) => i.id === `review:${today}` && i.open)
  const { now: current } = nowAndNext(tasks, timer, today)
  const { walled, look } = useWallpaper(ntp, preview)

  const add = (initial = {}) => setDialog({ initial })
  const side = ntp.sites || ntp.deadlines
  const edit = (task) => setDialog({ task })
  const openTask = (id) => {
    const task = tasks.find((t) => t.id === id)
    if (task) setDialog({ task })
  }

  useEffect(() => {
    document.title = 'New Tab'
    if (location.hash.includes('add=1')) setDialog({ initial: {} })
    if (location.hash.includes('tally=1')) setRitual('tally')
    if (location.hash.includes('review=1')) setRitual('review')
    const taskId = new URLSearchParams(location.hash.split('?')[1] ?? '').get('task')
    if (taskId) openTask(taskId)
    if (location.hash.includes('=1') || taskId) history.replaceState(null, '', '#/')
  }, [])

  // The morning plan, the evening review and the tally ask for you once each, when their time comes,
  // the review first. Closing Settings asks again (it used to be a page, and coming back to the new tab did).
  useEffect(() => {
    if (busy) return
    if (reviewDue) setRitual('review')
    else if (due.tally) setRitual('tally')
    else if (due.plan) setRitual('plan')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewDue, due.tally, due.plan, settingsOpen])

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
    <div className={`shell ntp${walled ? ' walled' : ''}${walled && look.bend ? ' bend' : ''}${ntp.bookmarks ? ' with-bar' : ''}`}>
      {walled && <GlassDefs />}
      {ntp.bookmarks && <BookmarksBar walled={walled} look={look} onBusy={setBmBusy} />}
      <header className="top">
        <span className="top-date muted">{longDate(now)}</span>
        <TopNav data={data} onCustomize={openCustomize} onSettings={() => go('/settings')} onRitual={setRitual} onTask={openTask} />
      </header>

      {ntp.header === 'greeting' && <Greeting now={now} name={ntp.name} />}
      {ntp.header === 'clock' && <h1 className="ntp-hello ntp-clock num">{hm(now)}</h1>}
      {ntp.header === 'none' && <h1 className="sr-only">New tab</h1>}

      <main className={`ntp-grid ${side ? '' : 'solo'}`}>
        <div className="ntp-search">
          <SearchBox ref={search} data={data} onCustomize={openCustomize} />
        </div>
        {ntp.sites && <DayStats data={data} now={now} />}
        {ntp.plan && <Schedule data={data} now={now} current={current} onAdd={add} onEdit={edit} />}
        {ntp.deadlines && (
          <aside className="ntp-side" aria-label="Deadlines">
            <TopPriority data={data} now={now} onEdit={edit} onTally={() => setRitual('tally')} />
            <DeadlineList data={data} onEdit={edit} />
          </aside>
        )}
      </main>

      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={tasks} today={today} dayStart={settings.dayStart} timerId={timer?.taskId} gated={settings.sites} onClose={() => setDialog(null)} />}
      {customizing && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closeCustomize} onPreview={previewLook} />}
      {settingsOpen && <SettingsPanel data={data} onClose={() => go('/')} />}
      {ritual === 'plan' && <PlanNudge data={data} onPlan={() => go('/plan')} onClose={closeRitual} />}
      {ritual === 'tally' && <TallyDialog data={data} onClose={closeRitual} />}
      {ritual === 'review' && <ReviewDialog data={data} onClose={closeRitual} />}
    </div>
  )
}
