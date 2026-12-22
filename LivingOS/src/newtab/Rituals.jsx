import { useEffect } from 'react'
import { colorHex } from '../shared/colors.js'
import { longDate } from '../shared/dates.js'
import { estimate } from '../shared/format.js'
import { goalText } from '../shared/goal.js'
import { saveRitual } from '../shared/ritual.js'
import { crossedToday, daysLeft, isUrgent, leftText, tallySlots } from '../shared/tally.js'
import { crossDay, deadlineTasks, todayTasks, toPlace } from '../shared/tasks.js'
import { Dialog } from '../ui/Dialog.jsx'
import { PriorityIcon } from '../ui/Priority.jsx'
import { Tally } from '../ui/Tally.jsx'
import '../ui/events.css'
import './tasks.css'

// Morning: once a day, a nudge to look over the day before it gets away, and to give a time to
// what's waiting for one (a block missed on an earlier day: every task has a time).
export function PlanNudge({ data, onPlan, onClose }) {
  const { tasks, today } = data
  useEffect(() => {
    saveRitual({ planSeen: today })
  }, [today])

  const open = todayTasks(tasks, today).filter((t) => !t.done)
  const unplaced = toPlace(tasks, today)
  const deadlines = deadlineTasks(tasks).slice(0, 2)
  const goal = goalText(data.settings, today)

  const footer = (
    <>
      <span className="grow" />
      <button className="pill quiet" onClick={onClose}>
        Later
      </button>
      <button className="pill" onClick={onPlan} autoFocus>
        Plan my day
      </button>
    </>
  )

  return (
    <Dialog title={longDate()} label="Plan your day" onClose={onClose} className="ritual-dialog" footer={footer}>
      <h3 className="ritual-h">Give today a shape</h3>
      <p className="muted ritual-p">
        {unplaced.length
          ? `${unplaced.length} ${unplaced.length === 1 ? 'task needs' : 'tasks need'} a time. Put each one somewhere in your day.`
          : open.length === 0
            ? 'Nothing planned for today yet. Add what you need to do, each at its time.'
            : 'Look over the day once more before it starts.'}
      </p>
      {goal && <p className="ritual-goal">Your goal: {goal}</p>}

      {unplaced.length > 0 && (
        <ul className="ritual-list">
          {unplaced.slice(0, 4).map((t) => (
            <li key={t.id}>
              <span className="color-dot" style={{ '--c': colorHex(t.color) ?? 'var(--line)' }} />
              <span className="ritual-item">{t.title}</span>
              {t.priority < 3 && <PriorityIcon level={t.priority} size={12} />}
              {t.estimate ? <span className="num muted small">{estimate(t.estimate)}</span> : null}
            </li>
          ))}
          {unplaced.length > 4 && <li className="muted small">and {unplaced.length - 4} more</li>}
        </ul>
      )}

      {deadlines.length > 0 && (
        <div className="ritual-deadlines">
          <span className="label">Coming up</span>
          {deadlines.map((t) => (
            <div key={t.id} className={`ritual-dl ${isUrgent(t, today) ? 'urgent' : ''}`}>
              <span className="ritual-item">{t.title}</span>
              <span className={`num small ${isUrgent(t, today) ? 'amber-c' : 'muted'}`}>{leftText(daysLeft(t, today))}</span>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  )
}

// Evening: one mark per deadline, scratched out by hand.
export function TallyDialog({ data, onClose }) {
  const { tasks, today } = data
  useEffect(() => {
    saveRitual({ tallySeen: today })
  }, [today])

  const list = deadlineTasks(tasks).filter((t) => tallySlots(t, today).includes('today') || crossedToday(t, today))
  const waiting = list.filter((t) => !crossedToday(t, today))
  const nearest = [...list].sort((a, b) => a.due.localeCompare(b.due))[0]

  const footer = (
    <>
      <span className="small muted">
        <span className="num">{list.length - waiting.length}</span> of <span className="num">{list.length}</span> marked
      </span>
      <span className="grow" />
      {waiting.length ? (
        <button className="pill quiet" onClick={onClose}>
          Later
        </button>
      ) : (
        <button className="pill" onClick={onClose} autoFocus>
          Done
        </button>
      )}
    </>
  )

  return (
    <Dialog title={longDate()} label="Cross out today" onClose={onClose} className="ritual-dialog tally-dialog" footer={footer}>
      <h3 className="ritual-h">Cross out today</h3>
      <p className="muted ritual-p">
        {waiting.length
          ? `One mark for each deadline. Click today’s mark to scratch it out. ${waiting.length} to go.`
          : nearest
            ? `All marked. ${nearest.title}: ${leftText(daysLeft(nearest, today)).toLowerCase()}.`
            : 'No deadlines to count down.'}
      </p>

      <ul className="tally-list">
        {list.map((t) => {
          const slots = tallySlots(t, today)
          const urgent = isUrgent(t, today)
          return (
            <li key={t.id} className={`tally-item ${crossedToday(t, today) ? 'marked' : ''}`}>
              <div className="tally-item-top">
                <span className="color-dot" style={{ '--c': colorHex(t.color) ?? 'var(--line)' }} />
                <span className="ritual-item">{t.title}</span>
                {t.priority < 3 && <PriorityIcon level={t.priority} size={12} />}
                <span className={`num small ${urgent ? 'amber-c' : 'muted'}`}>{leftText(daysLeft(t, today))}</span>
              </div>
              <Tally slots={slots} size={slots.length > 40 ? 'sm' : 'lg'} seed={t.id} urgent={urgent} onCross={slots.includes('today') ? () => crossDay(t.id, today) : undefined} />
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
