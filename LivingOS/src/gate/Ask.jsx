// The card on a shut site: go back, or fight a boss for a break. The same card comes back after a lost fight
// and when a break ends (then it asks "Worth it?"; the answers show on a later countdown). When no fight can
// start, the button says when the next one can.
import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { duration, hm, plural } from '../shared/format.js'
import { breakLengths, breakNo, defaultLength, fightsLeft, limitLeftSec, taskChoices, triesBackAt } from '../shared/gateFlow.js'
import { blockOf, minLabel } from '../shared/plan.js'
import { siteName } from '../shared/sites.js'
import { distractedSeconds, send } from '../shared/store.js'
import { Popover } from '../ui/Popover.jsx'
import { Back, Card, EmergencyLink, SiteIcon, target, urlMethod, urlState } from './parts.jsx'

const ANSWERS = [
  ['yes', 'Yes'],
  ['meh', 'Meh'],
  ['no', 'No'],
]

let counted = false // this page load's visit

// `over`: a pass just ended. `lost`: a fight just did. `open`: the site isn't shut (any more).
// `minutes`: the length you last fought for.
export function Ask({ domain, youtube, data, task, tries, lock, open, over, lost, minutes, error, onFight, onTask, onEmergency }) {
  const { settings, day, tasks, today } = data
  const [picking, setPicking] = useState(false)
  const [ready, setReady] = useState(!lost)
  const site = siteName(domain)
  const left = fightsLeft(tries, settings.attempts, Date.now()) // the gate's clock renders this every second
  const again = lost && left < settings.attempts // once they're all back, it's a new start
  const choices = youtube && !open && !lock ? taskChoices(tasks, task, today) : []
  const worth = over && (urlMethod === 'boss' || urlMethod === 'emergency')

  // One visit per page load. A break that ended belongs to the visit before it.
  useEffect(() => {
    if (counted || over || urlState === 'break') return
    counted = true
    send('gate:log', { field: 'visits' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Clicking is also how you attack: the last clicks of a fight mustn't press anything here.
  useEffect(() => {
    if (ready) return
    const id = setTimeout(() => setReady(true), 700)
    return () => clearTimeout(id)
  }, [ready])

  if (picking) {
    return (
      <Card picture={<SiteIcon domain={domain} />} title="Which task?">
        {choices.map((t) => (
          <button key={t.id} className="pill quiet gate-btn" onClick={() => onTask(t)}>
            <span>{t.title}</span>
          </button>
        ))}
        <button className="link small" onClick={() => setPicking(false)}>
          Never mind
        </button>
      </Card>
    )
  }

  const title = over
    ? `${urlState !== 'ended' ? 'Time’s up' : urlMethod === 'task' ? 'Visit over' : 'Break over'}${worth ? '. Worth it?' : ''}`
    : again
      ? 'Lost this one'
      : `${site} is done for today`
  const line = error || (worth ? <Worth domain={domain} /> : again && left > 0 ? `${plural(left, 'fight')} left` : null)

  let second
  if (open) {
    second = (
      <button className="pill quiet gate-btn" onClick={() => location.replace(target)}>
        <span>
          Open {site}, {duration(limitLeftSec(settings.budgetMin, distractedSeconds(day)))} left
        </span>
      </button>
    )
  } else if (lock || !left) {
    second = (
      <button className="pill quiet gate-btn" disabled>
        <span>{lock ? `Locked until ${minLabel(blockOf(lock).end)}` : `Next fight at ${hm(triesBackAt(tries))}`}</span>
      </button>
    )
  } else {
    second = <FightButton settings={settings} day={day} last={minutes} again={again} onFight={(m) => onFight(m, again)} />
  }

  return (
    <Card picture={<SiteIcon domain={domain} />} title={title} line={line}>
      <div className="gate-stack" inert={!ready}>
        <Back task={task} />
        {second}
        {choices.length > 0 && (
          <button className="link small" onClick={() => setPicking(true)}>
            I need it for a task
          </button>
        )}
        {!open && (lock || !left) && <EmergencyLink onClick={onEmergency} />}
      </div>
    </Card>
  )
}

// "Fight for 10 min", and an arrow for another length when there is one.
function FightButton({ settings, day, last, again, onFight }) {
  const lengths = breakLengths(settings.passLengths, settings.breakMin, breakNo(day))
  const [minutes, setMinutes] = useState(() => (lengths.includes(last) ? last : defaultLength(lengths, settings.breakMin)))
  const [anchor, setAnchor] = useState(null)

  return (
    <div className="gate-fight">
      <button className="pill quiet gate-btn" onClick={() => onFight(minutes)}>
        <span>
          {again ? 'Fight again' : 'Fight'} for {minutes} min
        </span>
      </button>
      {lengths.length > 1 && (
        <button className="gate-more" aria-label="Break length" aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}>
          <ChevronDown size={18} strokeWidth={1.75} />
        </button>
      )}
      {anchor && (
        <Popover anchor={anchor} onClose={() => setAnchor(null)} label="Break length" className="gate-menu">
          {lengths.map((m) => (
            <button
              key={m}
              className="num"
              aria-pressed={m === minutes}
              onClick={() => {
                setMinutes(m)
                setAnchor(null)
              }}
            >
              {m} min
            </button>
          ))}
        </Popover>
      )}
    </div>
  )
}

function Worth({ domain }) {
  const [answered, setAnswered] = useState(null)
  return (
    <div className="gate-worth" role="radiogroup" aria-label="Worth it?">
      {ANSWERS.map(([value, label]) => (
        <button
          key={value}
          className="chip"
          role="radio"
          aria-checked={answered === value}
          disabled={answered !== null && answered !== value}
          onClick={() => {
            if (answered !== null) return
            setAnswered(value)
            send('gate:worth', { domain, answer: value })
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
