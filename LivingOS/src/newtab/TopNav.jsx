import { BarChart3, CalendarDays, Settings as Cog, SlidersHorizontal } from 'lucide-react'
import { keysOf } from '../shared/shortcuts.js'
import { InboxButton } from './Inbox.jsx'

// The controls at the top right of the new tab, the planner and Time: notifications, the planner,
// Time, Customize and Settings. `current` marks the page you're on ('plan' | 'time'). `onRitual` and
// `onTask` let the list open the review, the tally or a task in place (the new tab); `onMenu(e, label, items, onPick)`
// opens a right-click menu, and `offer(message, back)` a note with Undo.
const tip = (name, id) => `${name}, ${keysOf(id, 'home')}`

export function TopNav({ current = null, data, onCustomize, onSettings, onRitual, onTask, onMenu, offer }) {
  return (
    <nav className="top-nav">
      {data && <InboxButton data={data} onRitual={onRitual} onTask={onTask} onSettings={onSettings} onMenu={onMenu} offer={offer} />}
      <a className="icon-btn" href="#/plan" data-tip={tip('Plan your day', 'plan')} aria-label="Plan your day" aria-current={current === 'plan' ? 'page' : undefined}>
        <CalendarDays size={16} strokeWidth={1.5} />
      </a>
      <a className="icon-btn" href="#/time" data-tip={tip('Time', 'time')} aria-label="Time" aria-current={current === 'time' ? 'page' : undefined}>
        <BarChart3 size={16} strokeWidth={1.5} />
      </a>
      <button className="icon-btn" data-tip={tip('Customize', 'customize')} aria-label="Customize new tab" onClick={onCustomize}>
        <SlidersHorizontal size={16} strokeWidth={1.5} />
      </button>
      <button className="icon-btn" data-tip={tip('Settings', 'settings')} aria-label="Settings" onClick={onSettings}>
        <Cog size={16} strokeWidth={1.5} />
      </button>
    </nav>
  )
}
