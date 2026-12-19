import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { clock, duration, estimate, hm } from '../shared/format.js'
import { distractedSeconds, focusElapsed, send } from '../shared/store.js'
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
  const [added, setAdded] = useState('')
  if (!data) return null

  const { tasks, focus, settings, day, passes, today } = data
  const { now: task } = nowAndNext(tasks, focus, today)
  const inFocus = focus && task && focus.taskId === task.id
  const usedMin = Math.floor(distractedSeconds(day) / 60)
  const share = settings.budgetMin ? Math.min(usedMin / settings.budgetMin, 1) : 1
  const live = Object.entries(passes).filter(([, p]) => p.end > now)

  return (
    <div className="popup">
      <section className="p-now">
        <div className="p-row">
          <span className="label">Now</span>
          <span className="mono muted small">{hm(now)}</span>
        </div>
        {task ? (
          <>
            <div className="p-title">{task.title}</div>
            <div className="mono muted small">
              {inFocus
                ? `${focus.runningSince ? 'Focusing' : 'Paused'} · ${clock(focusElapsed(focus, now))}`
                : task.estimate
                  ? `estimate ${estimate(task.estimate)}`
                  : 'Not started'}
            </div>
            <div className="p-actions">
              {!inFocus && (
                <button className="pill p-pill" onClick={() => send('focus:start', { taskId: task.id })}>
                  Start focus
                </button>
              )}
              {inFocus && focus.runningSince && (
                <button className="pill p-pill" onClick={() => send('focus:pause')}>
                  Pause
                </button>
              )}
              {inFocus && !focus.runningSince && (
                <button className="pill p-pill" onClick={() => send('focus:resume')}>
                  Resume
                </button>
              )}
              {inFocus && (
                <button className="link small" onClick={() => send('focus:end')}>
                  End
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
          <span className={`mono ${share >= 0.5 ? 'rose-c' : ''}`}>
            {usedMin} / {settings.budgetMin} min
          </span>
        </div>
        <div className="p-meter" aria-hidden="true">
          <span className={share >= 0.5 ? 'over' : ''} style={{ width: `${share * 100}%` }} />
        </div>
        {live.map(([domain, p]) => (
          <div className="p-row p-pass" key={domain}>
            <span>{siteName(domain)} pass</span>
            <span className="mono">{clock((p.end - now) / 1000)} left</span>
            <button className="link small" onClick={() => send('pass:end', { domain })}>
              End
            </button>
          </div>
        ))}
        <div className="p-row muted small">
          <span>Focused today</span>
          <span className="mono">
            {duration(day.segs.reduce((s, [a, b, k]) => (k === 'f' ? s + b - a : s), 0) + (focus?.runningSince ? (now - focus.runningSince) / 1000 : 0))}
          </span>
        </div>
      </section>

      <section className="p-block">
        <QuickAddInput compact onAdded={(t) => setAdded(t.title)} />
        {added && <p className="small muted p-added">Added “{added}”.</p>}
      </section>

      <button className="p-open" onClick={() => open()}>
        Open LivingOS <ArrowUpRight size={14} strokeWidth={1.5} />
      </button>
    </div>
  )
}
