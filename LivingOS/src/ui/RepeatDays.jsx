import { Check } from 'lucide-react'
import { dayKey, parseKey } from '../shared/dates.js'
import { repeatChoice } from '../shared/tasks.js'
import './repeat.css'

const WEEK = [
  [1, 'M', 'Monday'],
  [2, 'T', 'Tuesday'],
  [3, 'W', 'Wednesday'],
  [4, 'T', 'Thursday'],
  [5, 'F', 'Friday'],
  [6, 'S', 'Saturday'],
  [0, 'S', 'Sunday'],
]
const GROUPS = [
  ['Mon to Fri', [1, 2, 3, 4, 5]],
  ['Every day', [0, 1, 2, 3, 4, 5, 6]],
]

export const REPEAT_TIP = 'Copies the task to the days you tick, at the same time. With a deadline it repeats every week until then. Without one, each day gets one copy.'

const shortDay = (key) => parseKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

// Which weekdays a task is copied to: Mon to Fri or every day with one tick, or day by day. Up to the
// deadline (`due`), or the next of each day without one. `value` holds the weekdays ticked here; the task's
// own day and those that already have a copy (`taken`) are ticked and can't be changed. At the end, how
// many copies that makes and the last one's day; `short`, for a small card, says only how many.
export function RepeatDays({ value, onChange, from, due, taken, short, today = dayKey() }) {
  const { days, week } = repeatChoice({ from, due, picked: value, taken, today })
  const set = (list, on) => onChange(on ? [...new Set([...value, ...list])] : value.filter((d) => !list.includes(d)))

  const until = days.length > 0 && `${days.length > 1 ? 'until ' : ''}${shortDay(days[days.length - 1])}`

  return (
    <div className="repeat" role="group" aria-label="Repeat on">
      {GROUPS.map(([name, list]) => {
        const free = list.filter((d) => week[d].free)
        const on = free.length ? free.every((d) => week[d].on) : list.every((d) => week[d].on)
        return (
          <button type="button" key={name} className="repeat-all" role="checkbox" aria-checked={on} disabled={!free.length} onClick={() => set(list, !on)}>
            <span className="repeat-box" aria-hidden="true">
              {on && <Check size={10} strokeWidth={3} />}
            </span>
            {name}
          </button>
        )
      })}
      <span className="repeat-week">
        {WEEK.map(([d, letter, name]) => (
          <button type="button" key={d} className="repeat-day" role="checkbox" aria-checked={week[d].on} aria-label={name} title={name} disabled={!week[d].free} onClick={() => set([d], !week[d].on)}>
            {letter}
          </button>
        ))}
      </span>
      {until && (
        <span className="num muted small repeat-n" title={short ? `${days.length > 1 ? `${days.length} copies` : '1 copy'}, ${until}` : undefined}>
          +{days.length}
          {!short && `, ${until}`}
        </span>
      )}
    </div>
  )
}
