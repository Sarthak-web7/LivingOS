import { colorHex } from '../shared/colors.js'
import { minLabel } from '../shared/plan.js'
import { tallyOpen, tallyOpensAt, toCross } from '../shared/ritual.js'
import { crossedToday, daysLeft, isUrgent, tallySlots } from '../shared/tally.js'
import { deadlineTasks, topWithoutDeadline } from '../shared/tasks.js'
import { dayText } from '../ui/DatePicker.jsx'
import { PriorityIcon } from '../ui/Priority.jsx'
import { Tally } from '../ui/Tally.jsx'
import '../ui/events.css'

// Beside the schedule: each top-priority deadline as one row, days left in large type and one
// tally mark per day. In the evening, today's mark on each is yours to scratch out. `onMenu(e, task)` opens
// a row's right-click menu.
export function TopPriority({ data, now, onEdit, onTally, onCross, onMenu }) {
  const { tasks, settings, today } = data
  const all = deadlineTasks(tasks)
  const top = all.filter((t) => t.priority === 1)
  const topNoDue = topWithoutDeadline(tasks, today)
  const open = tallyOpen(settings, now)
  const waiting = toCross(tasks, today)

  return (
    <section className="side-sec" aria-label="Top priority">
      <div className="side-head">
        <h2 className="label" title={all.length ? `Tally opens at ${minLabel(tallyOpensAt(settings))}` : undefined}>
          Top priority
        </h2>
        <span className="grow" />
        {open && waiting.length > 0 && (
          <button className="chip tally-chip" onClick={onTally}>
            Cross out today
          </button>
        )}
      </div>

      {top.length || topNoDue.length ? (
        <ul className="prio-list">
          {top.map((t) => (
            <PrioRow key={t.id} task={t} today={today} open={open} onEdit={onEdit} onCross={onCross} onMenu={onMenu} />
          ))}
          {topNoDue.map((t) => (
            <li key={t.id} data-task={t.id} data-work="" className="prio-nodue" onContextMenu={(e) => onMenu(e, t)}>
              <PriorityIcon level={1} size={12} />
              <button className="prio-nodue-title" onClick={() => onEdit(t)}>
                {t.title}
              </button>
              <button className="link small" onClick={() => onEdit(t)}>
                Set deadline
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="side-empty">Nothing marked top priority.</p>
      )}
    </section>
  )
}

function countText(left) {
  if (left > 0) return { num: left, unit: left === 1 ? 'day' : 'days' }
  if (left === 0) return { num: 0, unit: 'today' }
  return { num: -left, unit: 'over' }
}

function PrioRow({ task, today, open, onEdit, onCross, onMenu }) {
  const slots = tallySlots(task, today)
  const left = daysLeft(task, today)
  const urgent = isUrgent(task, today)
  const { num, unit } = countText(left)
  const gone = slots.filter((s) => s === 'crossed' || s === 'missed').length
  const canCross = open && slots.includes('today')
  const hex = colorHex(task.color)

  return (
    <li data-task={task.id} data-work="" className={`prio ${urgent ? 'urgent' : ''}`} onContextMenu={(e) => onMenu(e, task)}>
      <div className="prio-count">
        <span className="prio-num num">{num}</span>
        <span className="prio-unit">{unit}</span>
      </div>
      <div className="prio-main">
        <button className="prio-title" onClick={() => onEdit(task)} title="Edit">
          {hex && <span className="color-dot" style={{ '--c': hex }} />}
          <span>{task.title}</span>
        </button>
        <span className="prio-due">
          {dayText(task.due, today)}
          {canCross && !crossedToday(task, today) ? ' · cross today' : ''}
        </span>
        <div title={`${gone} of ${slots.length} days gone`}>
          <Tally slots={slots} size={slots.length > 25 ? 'sm' : 'lg'} seed={task.id} urgent={urgent} onCross={canCross ? () => onCross(task.id) : undefined} />
        </div>
      </div>
    </li>
  )
}

// Under top priority: the other deadlines, one quiet line each.
export function DeadlineList({ data, onEdit, onMenu }) {
  const { tasks, today } = data
  const list = deadlineTasks(tasks).filter((t) => t.priority !== 1)
  if (!list.length) return null

  return (
    <section className="side-sec" aria-label="Deadlines">
      <div className="side-head">
        <h2 className="label">Deadlines</h2>
      </div>
      <ul className="dl-list">
        {list.map((t) => {
          const left = daysLeft(t, today)
          const urgent = isUrgent(t, today)
          return (
            <li key={t.id} data-task={t.id} data-work="" className="dl-row" onContextMenu={(e) => onMenu(e, t)}>
              <span className="color-dot" style={{ '--c': colorHex(t.color) ?? 'var(--line)' }} />
              <button className="dl-title" onClick={() => onEdit(t)} title="Edit">
                {t.title}
              </button>
              {t.priority === 2 && <PriorityIcon level={2} size={12} />}
              <span className={`dl-left num small ${urgent ? 'amber-c' : 'muted'}`}>{left < 0 ? `${-left}d over` : left === 0 ? 'today' : `${left}d`}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
