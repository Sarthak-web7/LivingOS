// A locked block, set ahead of time by the calm self: "Back" and the emergency exit. On YouTube it still opens
// for the block's own task.
import { useEffect, useRef, useState } from 'react'
import { taskPassMinutes } from '../shared/gateFlow.js'
import { blockOf, minLabel } from '../shared/plan.js'
import { siteName } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { nowAndNext } from '../shared/tasks.js'
import { Back, Card, EmergencyLink, SiteIcon, target } from './parts.jsx'

export function Locked({ domain, youtube, data, lock, nowMin, onEmergency }) {
  const { tasks, timer, today } = data
  const logged = useRef(false)
  const [error, setError] = useState('')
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
    else setError(`${siteName(domain)} didn't open. Try again.`)
  }

  return (
    <Card picture={<SiteIcon domain={domain} />} title={`Locked until ${minLabel(blockOf(lock).end)}`} line={error}>
      <Back task={backTo} />
      {youtube && (
        <button className="pill quiet gate-btn" onClick={visit}>
          <span>Open for {lock.title}</span>
        </button>
      )}
      <EmergencyLink onClick={onEmergency} />
    </Card>
  )
}
