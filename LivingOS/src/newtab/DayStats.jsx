import { Pause, Play, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { colorHex } from '../shared/colors.js'
import { clock, duration } from '../shared/format.js'
import { plannedSeconds } from '../shared/plan.js'
import { byYouSeconds, distractedSeconds, liveDay, productiveSeconds, send, timerElapsed } from '../shared/store.js'
import { Popover } from '../ui/Popover.jsx'

// Beside the search: today's productive and distracted time, and the timer for work away from a
// task's sites. With no timer, the task on now and play to start one; running, the timer reads like
// the other two numbers, with the task under it and a line toward its planned time, and it runs in
// the corner of every website too. Both numbers open the Time page, where the sites behind them
// are listed.
export function DayStats({ data, now, current }) {
  const { day, timer, settings, tasks } = data
  const live = liveDay(day, timer, now)
  const productive = productiveSeconds(live)
  const byYou = byYouSeconds(live)
  const distracted = distractedSeconds(day)
  const budget = settings.budgetMin * 60
  const share = budget ? Math.min(distracted / budget, 1) : 1
  const over = distracted >= budget / 2
  const [anchor, setAnchor] = useState(null)
  const timerTask = timer ? tasks.find((t) => t.id === timer.taskId) : null

  // The timer can stop elsewhere (the popup, a page's island): its card goes with it.
  useEffect(() => {
    if (!timer) setAnchor(null)
  }, [timer])

  return (
    <section className="daystats" aria-label="Today's time">
      <a className="ds" href="#/time" title={byYou > 0 ? `${duration(byYou)} added by you` : undefined}>
        <span className="ds-num num focus-c">{duration(productive)}</span>
        <span className="ds-label">Productive</span>
      </a>
      <a className="ds" href="#/time" title={`${Math.floor(distracted / 60)} of ${settings.budgetMin} min distraction budget`}>
        <span className={`ds-num num ${over ? 'rose-c' : ''}`}>{duration(distracted)}</span>
        <span className="ds-label">Distracted</span>
        <span className="ds-meter" aria-hidden="true">
          <span style={{ width: `${share * 100}%` }} />
        </span>
      </a>
      {timer ? (
        <TimerStat timer={timer} task={timerTask} now={now} open={Boolean(anchor)} onToggle={(e) => setAnchor(anchor ? null : e.currentTarget)} />
      ) : (
        current && (
          <button className="ds ds-timer" onClick={() => send('timer:start', { taskId: current.id })} title={`Start the timer for ${current.title}`} aria-label={`Start the timer for ${current.title}`}>
            <span className="ds-num">
              <span className="ds-play">
                <Play size={11} strokeWidth={0} fill="currentColor" />
              </span>
            </span>
            <span className="ds-label">{current.title}</span>
          </button>
        )
      )}
      {timer && anchor && <TimerPop timer={timer} task={timerTask} now={now} anchor={anchor} onClose={() => setAnchor(null)} />}
    </section>
  )
}

// The running timer as the third number: a live dot (pause bars when paused), the clock, the task,
// and a line toward its planned time when it has one. A press opens its card.
function TimerStat({ timer, task, now, open, onToggle }) {
  const running = Boolean(timer.runningSince)
  const elapsed = timerElapsed(timer, now)
  const planned = plannedSeconds(task)
  const title = task?.title ?? 'Timer'
  return (
    <button
      className={`ds ds-timer on ${running ? '' : 'paused'}`}
      aria-label={`Timer for ${title}, ${clock(elapsed)}${running ? '' : ', paused'}`}
      aria-expanded={open}
      title={title}
      onClick={onToggle}
    >
      <span className="ds-num num">
        {running ? <span className="ds-live" aria-hidden="true" /> : <Pause className="ds-paused" size={12} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
        {clock(elapsed)}
      </span>
      <span className="ds-label">{title}</span>
      {planned > 0 && (
        <span className="ds-meter amber" aria-hidden="true">
          <span style={{ width: `${Math.min(elapsed / planned, 1) * 100}%` }} />
        </span>
      )}
    </button>
  )
}

// The running timer's card, laid out like the Plan page's block card. Pause and Stop only: a task
// marks itself done once its planned time is in, and the schedule's tick does the rest.
function TimerPop({ timer, task, now, anchor, onClose }) {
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
        <span className="num">{clock(timerElapsed(timer, now))}</span>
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
