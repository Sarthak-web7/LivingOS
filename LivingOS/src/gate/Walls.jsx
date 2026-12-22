// The hard wall, set ahead of time by the calm self: a locked block. It has "Back" and the emergency
// exit. On YouTube a locked block still offers its own task as a visit.
import { useEffect, useRef, useState } from 'react'
import { taskPassMinutes } from '../shared/gateFlow.js'
import { blockOf, minLabel } from '../shared/plan.js'
import { send } from '../shared/store.js'
import { nowAndNext } from '../shared/tasks.js'
import { backLabel, Frame, target, TaskRing, useBack } from './parts.jsx'

export function Locked({ domain, youtube, data, lock, nowMin, used, onEmergency }) {
  const { day, tasks, timer, today } = data
  const logged = useRef(false)
  const [error, setError] = useState('')
  const { back } = useBack(day)
  // Done early, the lock still holds: Back goes to the next open task instead.
  const backTo = lock.done ? nowAndNext(tasks, timer, today, nowMin).now : lock

  useEffect(() => {
    if (logged.current) return
    logged.current = true
    send('gate:log', { field: 'locked' })
  }, [])

  async function visit() {
    const r = await send('pass:start', { domain, method: 'task', taskId: lock.id, minutes: taskPassMinutes(lock, today, nowMin) })
    if (r?.ok) location.replace(target)
    else setError('That visit could not start. Try again.')
  }

  return (
    <Frame tone="day">
      <TaskRing task={lock} value={used} label={`${Math.round(used * 100)}% of today's limit used`} />
      <h1 className="gate-q num">Locked until {minLabel(blockOf(lock).end)}</h1>
      {youtube && (
        <div className="gate-worth">
          <p className="gate-for">What for?</p>
          <div className="gate-chips">
            <button onClick={visit}>{lock.title}</button>
          </div>
        </div>
      )}
      {error && <p className="small rose-c gate-error">{error}</p>}
      <div className="gate-actions">
        <button className="pill wide" onClick={() => back(backTo)}>
          {backLabel(backTo)}
        </button>
        <button className="link small" onClick={onEmergency}>
          This is an emergency
        </button>
      </div>
    </Frame>
  )
}
