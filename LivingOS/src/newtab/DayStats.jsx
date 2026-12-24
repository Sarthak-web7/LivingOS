import { Pause, Play, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { clock, duration } from '../shared/format.js'
import { plannedSeconds } from '../shared/plan.js'
import { byYouSeconds, distractedSeconds, liveDay, productiveSeconds, send, taskToday } from '../shared/store.js'
import { todayTasks } from '../shared/tasks.js'
import { Popover } from '../ui/Popover.jsx'

// Beside the search: today's productive and distracted time, and the timer for work away from a
// task's sites. With no timer, play opens today's open tasks to pick the one it's for (none is picked
// for you: a book has no site, so nothing can guess); running, the timer reads like the other two
// numbers, with the task under it and a line toward its planned time, and it runs in the corner of
// every website too. Both numbers open the Time page, where the sites behind them are listed.
export function DayStats({ data, now, onMenu }) {
  const { day, timer, settings, tasks, today } = data
  const live = liveDay(day, timer, now)
  const productive = productiveSeconds(live)
  const byYou = byYouSeconds(live)
  const distracted = distractedSeconds(day)
  const budget = settings.budgetMin * 60
  const share = budget ? Math.min(distracted / budget, 1) : 1
  const over = distracted >= budget / 2
  const [anchor, setAnchor] = useState(null)
  const timerTask = timer ? tasks.find((t) => t.id === timer.taskId) : null
  const startable = todayTasks(tasks, today).filter((t) => !t.done)
  const toggle = (e) => setAnchor(anchor ? null : e.currentTarget)

  // The timer can start or stop elsewhere (the popup, a page's island): the open card goes with the
  // change, so the task list never turns into the timer's card under you.
  const running = Boolean(timer)
  useEffect(() => {
    setAnchor(null)
  }, [running])

  return (
    <section className="daystats" aria-label="Today's time" onContextMenu={onMenu}>
      <a className="ds" href="#/time" title={byYou > 0 ? `${duration(byYou)} added by you` : undefined}>
        <span className="ds-num num focus-c">{duration(productive)}</span>
        <span className="ds-label">Productive</span>
      </a>
      <a className="ds" href="#/time" title={`${Math.floor(distracted / 60)} of ${settings.budgetMin} min daily limit`}>
        <span className={`ds-num num ${over ? 'rose-c' : ''}`}>{duration(distracted)}</span>
        <span className="ds-label">Distracted</span>
        <span className="ds-meter" aria-hidden="true">
          <span style={{ width: `${share * 100}%` }} />
        </span>
      </a>
      {timer ? (
        <TimerStat timer={timer} task={timerTask} seconds={taskToday(day, timer, timer.taskId, now)} open={Boolean(anchor)} onToggle={toggle} />
      ) : (
        startable.length > 0 && (
          <button className="ds ds-timer" onClick={toggle} aria-expanded={Boolean(anchor)} aria-label="Start the timer">
            <span className="ds-num">
              <span className="ds-play">
                <Play size={11} strokeWidth={0} fill="currentColor" />
              </span>
            </span>
            <span className="ds-label">Timer</span>
          </button>
        )
      )}
      {timer && anchor && <TimerPop timer={timer} task={timerTask} seconds={taskToday(day, timer, timer.taskId, now)} anchor={anchor} onClose={() => setAnchor(null)} />}
      {!timer && anchor && <StartPop tasks={startable} anchor={anchor} onClose={() => setAnchor(null)} />}
    </section>
  )
}

// No timer yet: today's open tasks, by time, and you pick the one it's for.
function StartPop({ tasks, anchor, onClose }) {
  const start = (task) => async () => {
    onClose()
    await send('timer:start', { taskId: task.id })
  }
  return (
    <Popover anchor={anchor} onClose={onClose} className="timer-pop start-pop" label="Start the timer for">
      <p className="start-pop-label">Start the timer for</p>
      <ul className="start-pop-list">
        {tasks.map((t, i) => (
          <li key={t.id}>
            <button className="start-row" style={{ '--c': colorHex(t.color) ?? undefined }} autoFocus={i === 0} onClick={start(t)}>
              <span className="start-dot" aria-hidden="true" />
              <span className="start-title">{t.title}</span>
              <span className="start-at num">{t.start ?? 'Untimed'}</span>
            </button>
          </li>
        ))}
      </ul>
    </Popover>
  )
}

// The running timer as the third number: a live dot (pause bars when paused), the clock, the task,
// and a line toward its planned time when it has one. The clock is the task's time today, stacked
// (`seconds`): 10 minutes this morning, and a new timer starts at 10:00 with 50 left. A press opens
// its card.
function TimerStat({ timer, task, seconds, open, onToggle }) {
  const running = Boolean(timer.runningSince)
  const planned = plannedSeconds(task)
  const title = task?.title ?? 'Timer'
  return (
    <button
      className={`ds ds-timer on ${running ? '' : 'paused'}`}
      aria-label={`Timer for ${title}, ${clock(seconds)} today${running ? '' : ', paused'}`}
      aria-expanded={open}
      title={title}
      onClick={onToggle}
    >
      <span className="ds-num num">
        {running ? <span className="ds-live" aria-hidden="true" /> : <Pause className="ds-paused" size={12} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
        {clock(seconds)}
      </span>
      <span className="ds-label">{title}</span>
      {planned > 0 && (
        <span className="ds-meter amber" aria-hidden="true">
          <span style={{ width: `${Math.min(seconds / planned, 1) * 100}%` }} />
        </span>
      )}
    </button>
  )
}

// The running timer's card, laid out like the Plan page's block card. Pause and Stop only: a task
// marks itself done once its planned time is in, and the schedule's tick does the rest.
function TimerPop({ timer, task, seconds, anchor, onClose }) {
  const planned = plannedSeconds(task)
  const running = Boolean(timer.runningSince)
  const act = (type) => async () => {
    await send(type)
    if (type === 'timer:stop') onClose()
  }

  return (
    <Popover anchor={anchor} onClose={onClose} className="detail-pop timer-pop" label={task?.title ?? 'Timer'}>
      <header className="detail-head" style={{ '--c': colorHex(task?.color) ?? 'var(--ash)' }}>
        <span className="detail-title">{task?.title ?? 'Timer'}</span>
        <button className="icon-btn" aria-label="Close" onClick={onClose}>
          <X size={14} strokeWidth={1.75} />
        </button>
      </header>
      <p className="timer-pop-clock">
        <span className="num">{clock(seconds)}</span>
        {planned > 0 && <span className="timer-pop-of">of {duration(planned)} planned</span>}
      </p>
      <div className="detail-actions">
        <button className="chip" onClick={act(running ? 'timer:pause' : 'timer:resume')}>
          {running ? <Pause size={12} strokeWidth={1.75} /> : <Play size={12} strokeWidth={1.75} />} {running ? 'Pause' : 'Resume'}
        </button>
        <button className="chip" onClick={act('timer:stop')}>
          <Square size={11} strokeWidth={1.75} /> Stop
        </button>
      </div>
    </Popover>
  )
}
