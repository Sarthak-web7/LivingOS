import { BarChart3, CalendarDays, Settings as Cog, SlidersHorizontal } from 'lucide-react'

// The four controls at the top right of the new tab and the planner: the planner, Time, Customize
// and Settings. `current` marks the page you're on ('plan' | 'time').
export function TopNav({ current = null, onCustomize, onSettings }) {
  return (
    <nav className="top-nav">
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
