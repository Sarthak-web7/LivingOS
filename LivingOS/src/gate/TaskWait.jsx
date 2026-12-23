// YouTube for a task: the same 10-second countdown, then a task pass, with no fight.
import { taskPassMinutes } from '../shared/gateFlow.js'
import { siteName } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { Back, Card, SiteIcon, target, useCountdown } from './parts.jsx'

export function TaskWait({ domain, data, task, chosen, nowMin, onFail }) {
  const seconds = useCountdown(true, async () => {
    const r = await send('pass:start', { domain, method: 'task', taskId: chosen.id, minutes: taskPassMinutes(chosen, data.today, nowMin) })
    if (r?.ok) location.replace(target)
    else onFail()
  })
  return (
    <Card picture={<SiteIcon domain={domain} />} title={`${siteName(domain)} opens in ${seconds}`} line={`For ${chosen.title}`}>
      <Back task={task} />
    </Card>
  )
}
