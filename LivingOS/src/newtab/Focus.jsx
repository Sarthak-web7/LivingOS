import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { clock, estimate, hm } from '../shared/format.js'
import { focusElapsed, send } from '../shared/store.js'
import { setDone } from '../shared/tasks.js'
import { DayLine } from '../ui/DayLine.jsx'
import { go, useNow } from '../ui/hooks.js'

export function Focus({ data }) {
  const now = useNow(250)
  const { focus, tasks, settings, day, taskTime } = data
  const task = focus && tasks.find((t) => t.id === focus.taskId)
  const elapsed = focusElapsed(focus, now)

  useEffect(() => {
    document.title = task ? `${clock(elapsed)} · ${task.title}` : 'LivingOS · Focus'
  })

  if (!focus || !task) {
    return (
      <div className="stage">
        <p className="label">Focus</p>
        <h1 className="stage-title">No focus running.</h1>
        <a className="pill" href="#/">
          Back to Home
        </a>
      </div>
    )
  }

  const total = (taskTime[task.id] ?? 0) + (focus.runningSince ? Math.floor((now - focus.runningSince) / 1000) : 0)
  const endsAt = task.estimate ? focus.startedAt + task.estimate * 60_000 + (now - focus.startedAt - elapsed * 1000) : null
  const over = task.estimate && total > task.estimate * 60

  return (
    <div className="stage">
      <a className="link stage-back" href="#/">
        <ArrowLeft size={14} strokeWidth={1.5} /> Home
      </a>
      <p className="label">{focus.runningSince ? 'Focus' : 'Paused'}</p>
      <h1 className="stage-title">{task.title}</h1>
      <div className={`timer mono ${focus.runningSince ? '' : 'muted'}`} aria-live="off">
        {clock(elapsed)}
      </div>
      <p className="mono muted stage-meta">
        Started {hm(focus.startedAt)}
        {task.estimate ? ` · estimate ${estimate(task.estimate)}` : ''}
        {endsAt && !over ? ` · until ${hm(endsAt)}` : ''}
        {over ? <span className="rose-c"> · over the estimate</span> : null}
      </p>
      <div className="stage-actions">
        {focus.runningSince ? (
          <button className="pill wide" onClick={() => send('focus:pause')}>
            Pause
          </button>
        ) : (
          <button className="pill wide" onClick={() => send('focus:resume')}>
            Resume
          </button>
        )}
        <div className="stage-links">
          <button
            className="link"
            onClick={async () => {
              await send('focus:end')
              go('/')
            }}
          >
            End session
          </button>
          <button
            className="link"
            onClick={async () => {
              await send('focus:end')
              await setDone(task.id, true)
              go('/')
            }}
          >
            Mark done
          </button>
        </div>
      </div>
      <DayLine day={day} settings={settings} focus={focus} now={now} className="stage-dayline" />
    </div>
  )
}
