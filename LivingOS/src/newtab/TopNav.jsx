import { BarChart3, CalendarDays, Settings as Cog, SlidersHorizontal } from 'lucide-react'
import { InboxButton } from './Inbox.jsx'

// The controls at the top right of the new tab, the planner and Time: notifications, the planner,
// Time, Customize and Settings. `current` marks the page you're on ('plan' | 'time'). `onRitual` and
// `onTask` let the list open the review, the tally or a task in place (the new tab).
export function TopNav({ current = null, data, onCustomize, onSettings, onRitual, onTask }) {
  return (
    <nav className="top-nav">
      {data && <InboxButton data={data} onRitual={onRitual} onTask={onTask} />}
      <a className="icon-btn" href="#/plan" title="Plan your day" aria-label="Plan your day" aria-current={current === 'plan' ? 'page' : undefined}>
        <CalendarDays size={16} strokeWidth={1.5} />
      </a>
      <a className="icon-btn" href="#/time" title="Time" aria-label="Time" aria-current={current === 'time' ? 'page' : undefined}>
        <BarChart3 size={16} strokeWidth={1.5} />
      </a>
      <button className="icon-btn" title="Customize" aria-label="Customize new tab" onClick={onCustomize}>
        <SlidersHorizontal size={16} strokeWidth={1.5} />
      </button>
      <button className="icon-btn" title="Settings" aria-label="Settings" onClick={onSettings}>
        <Cog size={16} strokeWidth={1.5} />
      </button>
    </nav>
  )
}
