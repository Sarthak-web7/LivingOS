// A pass has ended. After a break (or an emergency pass) it asks "Worth it?"; the answers come back
// on later cards for this site. "Back" is the white button; another break or visit is a quiet link
// (before the limit is used, simply the site).
import { useState } from 'react'
import { duration } from '../shared/format.js'
import { limitLeftSec } from '../shared/gateFlow.js'
import { siteName } from '../shared/sites.js'
import { distractedSeconds, send } from '../shared/store.js'
import { backLabel, Frame, TaskRing, useBack } from './parts.jsx'

const ANSWERS = [
  ['yes', 'Yes'],
  ['meh', 'Meh'],
  ['no', 'No'],
]

export function Over({ domain, data, task, used, open, ended, method, onAgain }) {
  const [answered, setAnswered] = useState(null)
  const { back } = useBack(data.day)
  const left = duration(limitLeftSec(data.settings.budgetMin, distractedSeconds(data.day)))
  const ask = method === 'boss' || method === 'emergency'

  function answer(value) {
    setAnswered(value)
    send('gate:worth', { domain, answer: value })
  }

  return (
    <Frame tone="day">
      <TaskRing task={task} value={used} label={`${Math.round(used * 100)}% of today's limit used`} />
      <h1 className="gate-q">{ended ? 'Pass ended.' : 'Time’s up.'}</h1>
      {ask && (
        <div className="gate-worth">
          <p className="gate-for">Worth it?</p>
          <div className="gate-chips" role="radiogroup" aria-label="Worth it?">
            {ANSWERS.map(([value, label]) => (
              <button key={value} role="radio" aria-checked={answered === value} disabled={answered !== null && answered !== value} onClick={() => answered === null && answer(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="gate-actions">
        <button className="pill wide" onClick={() => back(task)}>
          {backLabel(task)}
        </button>
        <button className="link" onClick={onAgain}>
          {open ? `Open ${siteName(domain)}, ${left} left today` : method === 'task' ? 'Another visit' : 'Another break'}
        </button>
      </div>
    </Frame>
  )
}
