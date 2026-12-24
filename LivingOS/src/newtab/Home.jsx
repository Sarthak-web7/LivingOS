import { useCallback, useEffect, useRef, useState } from 'react'
import { longDate } from '../shared/dates.js'
import { hm } from '../shared/format.js'
import { sideMenu, statsMenu } from '../shared/pageMenu.js'
import { DAY_MIN, DEFAULT_BLOCK, minLabel } from '../shared/plan.js'
import { blockMenu, isOnce, slotMenu, workMenu } from '../shared/planMenu.js'
import { ritualDue, tallyOpen, toCross } from '../shared/ritual.js'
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
import { Schedule, slotAt } from './Schedule.jsx'
import { SearchBox } from './Search.jsx'
import { SettingsPanel } from './Settings.jsx'
import { TaskDialog } from './TaskDialog.jsx'
import { TopNav } from './TopNav.jsx'
import { usePage } from './usePage.jsx'
import { usePointed } from './usePointed.js'
import { useTaskActions } from './useTaskActions.jsx'
import { GlassDefs, useWallpaper } from './Wallpaper.jsx'
import './ntp.css'
import './wallpaper.css'

// The new tab: the search box first, like a browser's own, with today's productive and distracted
// time beside it. Under it, today as a calendar (tasks are added by clicking an hour), and beside
// that your top-priority deadlines counting down. Right-click anything for what you can do with it; the
// keys (shared/shortcuts.js) act on the task under the mouse.
export function Home({ data, settingsOpen = false, onShortcuts }) {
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
  const addAt = (start) => add({ day: today, start: minLabel(start), estimate: Math.min(DEFAULT_BLOCK, DAY_MIN - start) })
  const side = ntp.sites || ntp.deadlines
  const edit = (task) => setDialog({ task })
  const act = useTaskActions({ data, now, onEdit: edit })
  const { plan, at, filled } = act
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

  // ----- Keys, on the task under the mouse or the one the keyboard is on -----
  const pointed = usePointed()
  function pointedTask() {
    const el = pointed()?.el.closest('[data-task]')
    const task = tasks.find((t) => t.id === el?.dataset.task)
    return task ? { task, row: 'work' in el.dataset } : null // `row`: a deadline's, not a block's
  }
  // The search has the cursor when a tab opens: let it go, or the next Ctrl+V would be for the search.
  const take = (mode) => () => {
    const p = getSelection().isCollapsed && pointedTask()
    if (!p || p.row) return false
    act.take([p.task.id], mode)
    if (document.activeElement?.matches('.search-input')) document.activeElement.blur()
  }
  // Not on a repeat's row: it stands for all its sessions, and its menu says so.
  const onOne = (fn) => () => {
    const p = pointedTask()
    if (!p || (p.row && !isOnce(p.task, tasks))) return false
    fn([p.task.id])
  }
  function pasteHere() {
    if (!plan.clip) return false
    const p = pointed()
    const lane = p?.y !== undefined && p.el.closest('.sched-lane')
    act.paste({ day: today, start: lane ? slotAt(lane, p.y) : undefined })
  }

  const page = usePage({
    page: 'home',
    data,
    act,
    walled,
    look,
    pointed: () => pointedTask()?.task.id,
    run: {
      'new-task': () => add(),
      home: () => search.current?.focus(),
      customize: openCustomize,
      settings: () => go('/settings'),
      shortcuts: onShortcuts,
      copy: take('copy'),
      cut: take('cut'),
      paste: pasteHere,
      duplicate: () => {
        const p = pointedTask()
        if (!p || p.row) return false
        act.again([p.task.id])
      },
      done: onOne(act.toggleDone),
      delete: onOne(act.remove),
    },
  })

  // ----- Right-click menus -----
  const onTaskMenu = (e, task) =>
    page.openMenu(e, 'Task actions', blockMenu({ tasks: [task], all: tasks, filled, at, timer, gated: settings.sites, page: 'home' }), (row, inside, rect) => act.doTasks(row, inside, [task.id], rect))
  const onSlotMenu = (e, start) =>
    page.openMenu(
      e,
      'Day actions',
      slotMenu({ day: today, all: tasks, clip: plan.clip, at, undo: plan.undoLabel, redo: plan.redoLabel, page: 'home' }),
      (row, inside, rect) => {
        if (row.id === 'new') addAt(start)
        else if (row.id === 'plan') go('/plan')
        else act.doDay(row, inside, { day: today, start }, rect)
      },
      { slot: start },
    )
  const waiting = tallyOpen(settings, now) ? toCross(tasks, today) : []
  const onWorkMenu = (e, task) =>
    page.openMenu(e, 'Task actions', workMenu({ task, all: tasks, filled, at, timer, gated: settings.sites, crossable: waiting.some((t) => t.id === task.id) }), (row, inside, rect) => act.doWork(row, inside, task.id, rect))
  const onStatsMenu = (e) => {
    const task = timer && tasks.find((t) => t.id === timer.taskId)
    page.openMenu(e, 'Time actions', statsMenu({ timer, task, startable: page.startable }), (row) => {
      if (row.id === 'edit') edit(task)
      else if (row.id === 'hide') page.showPart('sites', false)
      else page.onPagePick(row)
    })
  }
  const onSideMenu = (e) =>
    page.openMenu(e, 'Panel actions', sideMenu({ waiting: waiting.length }), (row) => {
      if (row.id === 'tally') setRitual('tally')
      else if (row.id === 'hide') page.showPart('deadlines', false)
      else page.onPagePick(row)
    })

  // Typing anywhere on the page goes into the search box, as on Chrome's own new tab.
  useEffect(() => {
    const onKey = (e) => {
      if (busy || e.defaultPrevented || document.querySelector('.dialog, .ctx, .date-pop')) return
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
        <TopNav data={data} onCustomize={openCustomize} onSettings={() => go('/settings')} onRitual={setRitual} onTask={openTask} onMenu={page.openMenu} offer={act.offer} />
      </header>

      {ntp.header === 'greeting' && <Greeting now={now} name={ntp.name} />}
      {ntp.header === 'clock' && <h1 className="ntp-hello ntp-clock num">{hm(now)}</h1>}
      {ntp.header === 'none' && <h1 className="sr-only">New tab</h1>}

      <main className={`ntp-grid ${side ? '' : 'solo'}`}>
        <div className="ntp-search">
          <SearchBox ref={search} data={data} onCustomize={openCustomize} onEdit={openTask} onMenu={page.openMenu} offer={act.offer} />
        </div>
        {ntp.sites && <DayStats data={data} now={now} onMenu={onStatsMenu} />}
        {ntp.plan && (
          <Schedule
            data={data}
            now={now}
            current={current}
            filled={filled}
            cut={act.cut}
            held={page.menu?.slot}
            onAdd={addAt}
            onEdit={edit}
            onToggle={(task) => act.mark([task.id], !task.done)}
            onMenu={onTaskMenu}
            onSlotMenu={onSlotMenu}
          />
        )}
        {ntp.deadlines && (
          <aside className="ntp-side" aria-label="Deadlines" onContextMenu={onSideMenu}>
            <TopPriority data={data} now={now} onEdit={edit} onTally={() => setRitual('tally')} onCross={act.cross} onMenu={onWorkMenu} />
            <DeadlineList data={data} onEdit={edit} onMenu={onWorkMenu} />
          </aside>
        )}
      </main>

      {dialog && <TaskDialog task={dialog.task} initial={dialog.initial} tasks={tasks} today={today} dayStart={settings.dayStart} timerId={timer?.taskId} gated={settings.sites} splits change={act.inDialog(dialog.task)} onClose={() => setDialog(null)} />}
      {customizing && <CustomizePanel ntp={{ ...ntp, ...preview }} onClose={closeCustomize} onPreview={previewLook} />}
      {settingsOpen && <SettingsPanel data={data} onClose={() => go('/')} />}
      {ritual === 'plan' && <PlanNudge data={data} onPlan={() => go('/plan')} onClose={closeRitual} />}
      {ritual === 'tally' && <TallyDialog data={data} onCross={act.cross} onClose={closeRitual} />}
      {ritual === 'review' && <ReviewDialog data={data} onClose={closeRitual} />}
      {act.layer}
      {page.layer}
    </div>
  )
}
