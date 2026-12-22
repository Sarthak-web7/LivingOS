// The page a listed site is swapped for once the day's limit is used, or during a locked block. It picks
// the screen: the locked wall, or the card about your current task; then the pause, the draw and the fight. A pass that ends brings the tab back with ?state=expired|ended.
import { useEffect, useState } from 'react'
import { lockedNow } from '../shared/lock.js'
import { hostOf, matchDomain, siteName } from '../shared/sites.js'
import { distractedSeconds } from '../shared/store.js'
import { nowAndNext } from '../shared/tasks.js'
import { useData, useNow } from '../ui/hooks.js'
import { Card } from './Card.jsx'
import { Draw } from './Draw.jsx'
import { Emergency } from './Emergency.jsx'
import { Over } from './Over.jsx'
import { Frame, home, target, urlMethod, urlState } from './parts.jsx'
import { Pause } from './Pause.jsx'
import { Locked } from './Walls.jsx'

const firstStep = urlState === 'expired' || urlState === 'ended' ? 'over' : urlState === 'break' ? 'pause' : 'card'

export function Gate() {
  const data = useData()
  const now = useNow(1000)
  const [step, setStep] = useState(firstStep) // card | pause | draw | over | emergency
  const [minutes, setMinutes] = useState(null) // the break length chosen on the pause

  const domain = data ? matchDomain(hostOf(target), data.settings.sites) : null
  const pass = domain ? data.passes[domain] : null
  const open = Boolean(domain) && !data.gated.includes(domain) // not shut (any more): before the limit, or a new day

  useEffect(() => {
    document.title = domain ? `${siteName(domain)} - LivingOS` : 'LivingOS gate'
  }, [domain])

  // A pass started in another tab, the site isn't shut any more, or it came off the list: just go.
  useEffect(() => {
    if (!data || !target || step === 'over') return
    if (!domain || open || (pass && pass.end > Date.now())) location.replace(target)
  }, [data, domain, open, pass, step])

  if (!data) return null
  if (!target) {
    return (
      <Frame>
        <h1 className="gate-q">Nothing to open.</h1>
        <div className="gate-actions">
          <a className="pill wide" href={home()}>
            Back to LivingOS
          </a>
        </div>
      </Frame>
    )
  }
  // No site to gate, one that's open, or a live pass: the effect above forwards you. Render nothing meanwhile,
  // so a gate that loads during the instant a pass is starting doesn't count as a visit.
  if (!domain || (step !== 'over' && (open || (pass && pass.end > Date.now())))) return null

  const { settings, day, tasks, timer, today } = data
  const nowMin = Math.floor((now - new Date(now).setHours(0, 0, 0, 0)) / 60000)
  const usedMin = Math.floor(distractedSeconds(day) / 60)
  const used = settings.budgetMin > 0 ? Math.min(usedMin / settings.budgetMin, 1) : 1
  const youtube = domain === 'youtube.com'
  const { now: task } = nowAndNext(tasks, timer, today, nowMin)
  const lock = lockedNow(tasks, today, nowMin)
  const common = { domain, data, task, nowMin, usedMin, used, youtube }
  const toEmergency = () => setStep('emergency')

  if (step === 'emergency') return <Emergency {...common} />
  if (step === 'over') return <Over {...common} open={open} ended={urlState === 'ended'} method={urlMethod} onAgain={() => setStep('card')} />
  if (lock) return <Locked {...common} lock={lock} onEmergency={toEmergency} />
  if (step === 'draw') return <Draw {...common} minutes={minutes} onEmergency={toEmergency} />
  if (step === 'pause') {
    return (
      <Pause
        {...common}
        initialBreak={urlState === 'break'}
        onEmergency={toEmergency}
        onDraw={(m) => {
          setMinutes(m)
          setStep('draw')
        }}
      />
    )
  }
  return <Card {...common} onIn={() => setStep('pause')} />
}
