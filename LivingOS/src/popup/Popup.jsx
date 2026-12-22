import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { clock, duration, estimate, hm } from '../shared/format.js'
import { distractedSeconds, liveDay, productiveSeconds, send, taskToday } from '../shared/store.js'
import { siteName } from '../shared/sites.js'
import { nowAndNext } from '../shared/tasks.js'
import { QuickAddInput } from '../newtab/QuickAdd.jsx'
import { useData, useNow } from '../ui/hooks.js'

const open = (route = '/') => {
  chrome.tabs.create({ url: chrome.runtime.getURL(`newtab.html#${route}`) })
  close()
}

export function Popup() {
  const data = useData()
  const now = useNow(1000)
  const [added, setAdded] = useState(null) // the task just added, to say where it went
  if (!data) return null

  const { tasks, timer, settings, day, passes, today } = data
  const { now: task } = nowAndNext(tasks, timer, today)
  const onTimer = timer && task && timer.taskId === task.id
  const usedMin = Math.floor(distractedSeconds(day) / 60)
  const share = settings.budgetMin ? Math.min(usedMin / settings.budgetMin, 1) : 1
  const live = Object.entries(passes).filter(([, p]) => p.end > now)

  return (
    <div className="popup">
      <section className="p-now">
        <div className="p-row">
          <span className="label">Now</span>
          <span className="num muted small">{hm(now)}</span>
        </div>
        {task ? (
          <>
            <div className="p-title">{task.title}</div>
            <div className="num muted small">
              {onTimer
                ? `${timer.runningSince ? 'Timer' : 'Paused'} ${clock(taskToday(day, timer, timer.taskId, now))}`
                : task.estimate
                  ? `estimate ${estimate(task.estimate)}`
                  : 'Not started'}
            </div>
            <div className="p-actions">
              {!onTimer && (
                <button className="pill p-pill" onClick={() => send('timer:start', { taskId: task.id })}>
                  Start timer
                </button>
              )}
              {onTimer && timer.runningSince && (
                <button className="pill p-pill" onClick={() => send('timer:pause')}>
                  Pause
                </button>
              )}
              {onTimer && !timer.runningSince && (
                <button className="pill p-pill" onClick={() => send('timer:resume')}>
                  Resume
                </button>
              )}
              {onTimer && (
                <button className="link small" onClick={() => send('timer:stop')}>
                  Stop
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="p-title muted">Nothing planned.</div>
        )}
      </section>

      <section className="p-block">
        <div className="p-row">
          <span className="muted">Distracted</span>
          <span className={`num ${share >= 0.5 ? 'rose-c' : ''}`}>
            {usedMin} / {settings.budgetMin} min
          </span>
        </div>
        <div className="p-meter" aria-hidden="true">
          <span className={share >= 0.5 ? 'over' : ''} style={{ width: `${share * 100}%` }} />
        </div>
        {live.map(([domain, p]) => (
          <div className="p-row p-pass" key={domain}>
            <span>{siteName(domain)} pass</span>
            <span className="num">{clock((p.end - now) / 1000)} left</span>
            <button className="link small" onClick={() => send('pass:end', { domain })}>
              End
            </button>
          </div>
        ))}
        <div className="p-row muted small">
          <span>Productive today</span>
          <span className="num">
            {duration(productiveSeconds(liveDay(day, timer, now)))}
          </span>
        </div>
      </section>

      <section className="p-block">
        <QuickAddInput compact onAdded={setAdded} />
        {added && <p className="small muted p-added">Added “{added.title}” at {added.start}.</p>}
      </section>

      <button className="p-open" onClick={() => open()}>
        Open LivingOS <ArrowUpRight size={14} strokeWidth={1.5} />
      </button>
    </div>
  )
}
