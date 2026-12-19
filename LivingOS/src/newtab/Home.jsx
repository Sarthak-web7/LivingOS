import { BarChart3, Play, Plus, Settings as Cog, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { daysUntil, longDate, parseKey } from '../shared/dates.js'
import { duration, estimate, hm } from '../shared/format.js'
import { distractedSeconds, focusElapsed, focusedSeconds, send } from '../shared/store.js'
import {
  laterTasks,
  nextDeadline,
  nowAndNext,
  patchTask,
  removeTask,
  setDone,
  todayTasks,
  updateTasks,
} from '../shared/tasks.js'
import { DayLine } from '../ui/DayLine.jsx'
import { go, useNow } from '../ui/hooks.js'
import { QuickAddOverlay } from './QuickAdd.jsx'

export function Home({ data }) {
  const now = useNow(1000)
  const [adding, setAdding] = useState(false)
  const { settings, tasks, focus, day, today } = data

  useEffect(() => {
    document.title = 'LivingOS'
    if (location.hash.includes('add=1')) {
      history.replaceState(null, '', '#/')
      setAdding(true)
    }
    const onKey = (e) => {
      if (e.target.closest('input, textarea')) return
      if (e.key === 'a' || e.key === 'n') {
        e.preventDefault()
        setAdding(true)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="shell">
      <header className="top">
        <span className="top-date">{longDate(now)}</span>
        <nav className="top-nav">
          <a className="icon-btn" href="#/time" title="Time" aria-label="Time">
            <BarChart3 size={16} strokeWidth={1.5} />
          </a>
          <a className="icon-btn" href="#/settings" title="Settings" aria-label="Settings">
            <Cog size={16} strokeWidth={1.5} />
          </a>
        </nav>
      </header>

      <DayLine day={day} settings={settings} focus={focus} now={now} className="home-dayline" />

      <main className="home-grid">
        <NowPanel data={data} now={now} onAdd={() => setAdding(true)} />
        <TodayPanel tasks={tasks} focus={focus} today={today} onAdd={() => setAdding(true)} />
      </main>

      <Footer data={data} now={now} />
      {adding && <QuickAddOverlay onClose={() => setAdding(false)} />}
    </div>
  )
}

function NowPanel({ data, now, onAdd }) {
  const { tasks, focus, taskTime, today } = data
  const { now: current, next, open } = nowAndNext(tasks, focus, today)
  const inFocus = focus && current && focus.taskId === current.id

  if (!current) {
    const doneToday = todayTasks(tasks, today).length > 0
    return (
      <section className="now">
        <div className="label">Now</div>
        <h1 className="now-title muted">{doneToday ? 'Today’s list is done.' : 'Nothing planned.'}</h1>
        <p className="now-meta">{doneToday ? 'Add something or call it a day.' : 'Add the first thing you need to do today.'}</p>
        <div className="now-actions">
          <button className="pill" onClick={onAdd}>
            Add a task
          </button>
        </div>
      </section>
    )
  }

  const tracked = (taskTime[current.id] ?? 0) + (inFocus && focus.runningSince ? Math.floor((now - focus.runningSince) / 1000) : 0)
  const meta = [
    inFocus ? `${focus.runningSince ? 'Focusing' : 'Paused'} · ${duration(focusElapsed(focus, now))} this session` : null,
    tracked > 59 && !inFocus ? `${duration(tracked)} so far` : null,
    current.estimate ? `estimate ${estimate(current.estimate)}` : null,
    current.due ? dueText(current.due, today) : null,
  ].filter(Boolean)

  async function startFocus() {
    await send('focus:start', { taskId: current.id })
    go('/focus')
  }

  return (
    <section className="now">
      <div className="label">Now</div>
      <h1 className="now-title">{current.title}</h1>
      <p className="now-meta mono">{meta.join(' · ') || `${open.length} open today`}</p>
      <div className="now-actions">
        {inFocus ? (
          <a className="pill" href="#/focus">
            Open focus
          </a>
        ) : (
          <button className="pill" onClick={startFocus}>
            Start focus
          </button>
        )}
      </div>
      {next && (
        <p className="now-next">
          <span className="label">Next</span>
          <span>{next.title}</span>
          {next.estimate ? <span className="mono muted">{estimate(next.estimate)}</span> : null}
        </p>
      )}
    </section>
  )
}

function dueText(due, today) {
  const d = daysUntil(due, today)
  if (d < 0) return `overdue ${-d}d`
  if (d === 0) return 'due today'
  if (d === 1) return 'due tomorrow'
  if (d < 7) return `due ${parseKey(due).toLocaleDateString('en-GB', { weekday: 'short' })}`
  return `due ${parseKey(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}

function TodayPanel({ tasks, focus, today, onAdd }) {
  const list = todayTasks(tasks, today)
  const later = laterTasks(tasks, today)
  const done = list.filter((t) => t.done).length
  const [showLater, setShowLater] = useState(false)
  const dragId = useRef(null)

  async function drop(targetId) {
    const from = dragId.current
    dragId.current = null
    if (!from || from === targetId) return
    await updateTasks((all) => {
      const order = list.filter((t) => !t.done).map((t) => t.id)
      const moved = order.filter((id) => id !== from)
      moved.splice(moved.indexOf(targetId), 0, from)
      const base = Date.now()
      return all.map((t) => (moved.includes(t.id) ? { ...t, order: base + moved.indexOf(t.id) } : t))
    })
  }

  return (
    <section className="today">
      <div className="today-head">
        <span className="label">Today</span>
        <span className="mono muted small">{list.length ? `${done} of ${list.length} done` : ''}</span>
      </div>
      <ul className="tasks">
        {list.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            today={today}
            active={focus?.taskId === t.id}
            onDragStart={() => (dragId.current = t.id)}
            onDrop={() => drop(t.id)}
          />
        ))}
        <li>
          <button className="task-add" onClick={onAdd}>
            <Plus size={16} strokeWidth={1.5} />
            Add a task
            <span className="kbd">A</span>
          </button>
        </li>
      </ul>
      {later.length > 0 && (
        <div className="later">
          <button className="link" onClick={() => setShowLater(!showLater)}>
            {showLater ? 'Hide later' : `${later.length} later`}
          </button>
          {showLater && (
            <ul className="tasks">
              {later.map((t) => (
                <TaskRow key={t.id} task={t} today={today} later />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

function TaskRow({ task, today, active, later, onDragStart, onDrop }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const due = task.due ? daysUntil(task.due, today) : null
  const urgent = due !== null && due <= 2

  async function save() {
    setEditing(false)
    const clean = title.trim()
    if (clean && clean !== task.title) await patchTask(task.id, { title: clean })
    else setTitle(task.title)
  }

  return (
    <li
      className={`task ${task.done ? 'done' : ''} ${active ? 'active' : ''}`}
      draggable={!task.done && !later && !editing}
      onDragStart={onDragStart}
      onDragOver={(e) => onDrop && e.preventDefault()}
      onDrop={onDrop}
    >
      <button
        className="check"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.done ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
        onClick={async () => {
          if (active && !task.done) await send('focus:end')
          await setDone(task.id, !task.done)
        }}
      >
        {task.done && (
          <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
            <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {editing ? (
        <input
          className="task-edit"
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              setTitle(task.title)
              setEditing(false)
            }
          }}
        />
      ) : (
        <span className="task-title" onDoubleClick={() => !task.done && setEditing(true)} title="Double-click to rename">
          {task.title}
          {task.tag && <span className="task-tag">#{task.tag}</span>}
        </span>
      )}
      <span className="task-side">
        {later && task.day && <span className="mono muted small">{dueText(task.day, today).replace('due ', '')}</span>}
        {due !== null && !task.done && (
          <span className={`small ${urgent ? 'amber-c' : 'muted'}`}>{dueText(task.due, today)}</span>
        )}
        {task.estimate ? <span className="mono muted small">{estimate(task.estimate)}</span> : null}
        {!task.done && !later && (
          <button
            className="icon-btn task-action"
            title="Focus on this"
            aria-label={`Focus on ${task.title}`}
            onClick={async () => {
              await send('focus:start', { taskId: task.id })
              go('/focus')
            }}
          >
            <Play size={14} strokeWidth={1.5} />
          </button>
        )}
        <button
          className="icon-btn task-action"
          title="Delete"
          aria-label={`Delete ${task.title}`}
          onClick={async () => {
            if (active) await send('focus:end')
            await removeTask(task.id)
          }}
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </button>
      </span>
    </li>
  )
}

function Footer({ data, now }) {
  const { day, focus, settings, tasks, today } = data
  const running = focus?.runningSince ? Math.floor((now - focus.runningSince) / 1000) : 0
  const focused = focusedSeconds(day) + running
  const distractedMin = Math.floor(distractedSeconds(day) / 60)
  const overHalf = distractedMin >= settings.budgetMin / 2
  const deadline = nextDeadline(tasks, today)
  const until = deadline ? daysUntil(deadline.due, today) : null

  return (
    <footer className="home-foot">
      <span>
        <span className="muted">Focused</span> <span className="mono">{duration(focused)}</span>
      </span>
      <span>
        <span className="muted">Distracted</span>{' '}
        <span className={`mono ${overHalf ? 'rose-c' : ''}`}>
          {distractedMin} / {settings.budgetMin} min
        </span>
      </span>
      {deadline && (
        <span className={until <= 2 ? 'amber-c' : 'muted'}>
          {deadline.title} · {until === 0 ? 'today' : until === 1 ? '1 day' : `${until} days`}
        </span>
      )}
      <span className="mono muted foot-clock">{hm(now)}</span>
    </footer>
  )
}
