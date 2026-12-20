import { Play } from 'lucide-react'
import { clock, duration } from '../shared/format.js'
import { distractedSeconds, focusedSeconds, focusElapsed, send } from '../shared/store.js'
import { go } from '../ui/hooks.js'

// Beside the search: today's focused and distracted time, and the way into focus.
// Both numbers open the Time page, where the sites behind them are listed.
export function DayStats({ data, now, current }) {
  const { day, focus, settings } = data
  const running = focus?.runningSince ? Math.floor((now - focus.runningSince) / 1000) : 0
  const focused = focusedSeconds(day) + running
  const distracted = distractedSeconds(day)
  const budget = settings.budgetMin * 60
  const share = budget ? Math.min(distracted / budget, 1) : 1
  const over = distracted >= budget / 2

  async function start() {
    await send('focus:start', { taskId: current.id })
    go('/focus')
  }

  return (
    <section className="daystats" aria-label="Today's time">
      <a className="ds" href="#/time">
        <span className="ds-num num focus-c">{duration(focused)}</span>
        <span className="ds-label">Focused</span>
      </a>
      <a className="ds" href="#/time" title={`${Math.floor(distracted / 60)} of ${settings.budgetMin} min distraction budget`}>
        <span className={`ds-num num ${over ? 'rose-c' : ''}`}>{duration(distracted)}</span>
        <span className="ds-label">Distracted</span>
        <span className="ds-meter" aria-hidden="true">
          <span style={{ width: `${share * 100}%` }} />
        </span>
      </a>
      {focus ? (
        <a className="focus-go on" href="#/focus" aria-label="Back to focus">
          <span className="dot" />
          <span className="num">{clock(focusElapsed(focus, now))}</span>
        </a>
      ) : (
        current && (
          <button className="focus-go" onClick={start} title={`Focus on ${current.title}`} aria-label={`Focus on ${current.title}`}>
            <Play size={15} strokeWidth={2} />
          </button>
        )
      )}
    </section>
  )
}
