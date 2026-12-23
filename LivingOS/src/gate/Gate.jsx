// The page a listed site is swapped for once the day's limit is used, or during a locked block: one card on your
// wallpaper. It picks what the card is: go back or fight (Ask), the fight, the countdown to a task's visit, the
// locked wall, the emergency exit. A pass that ends brings the tab back with ?state=expired|ended.
import { useEffect, useState } from 'react'
import { useWallpaper } from '../newtab/Wallpaper.jsx'
import { lockedNow } from '../shared/lock.js'
import { hostOf, matchDomain, siteName } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { nowAndNext } from '../shared/tasks.js'
import { useData, useNow } from '../ui/hooks.js'
import { Ask } from './Ask.jsx'
import { Emergency } from './Emergency.jsx'
import { Fight } from './Fight.jsx'
import { Locked } from './Locked.jsx'
import { Back, Card, target, urlState } from './parts.jsx'
import { TaskWait } from './TaskWait.jsx'
import { useTries } from './tries.js'

export function Gate() {
  const data = useData()
  return (
    data && (
      <>
        <Wall ntp={data.ntp} />
        <Screen data={data} />
      </>
    )
  )
}

// The new tab's photo and look, behind every screen.
function Wall({ ntp }) {
  useWallpaper(ntp, null)
  return null
}

function Screen({ data }) {
  const now = useNow(1000)
  const [step, setStep] = useState('ask') // ask | fight | task | emergency
  const [over, setOver] = useState(urlState === 'expired' || urlState === 'ended') // a pass just ended
  const [lost, setLost] = useState(false)
  const [fight, setFight] = useState(null) // { minutes, again }: the break being fought for, and whether it's straight after a loss
  const [chosen, setChosen] = useState(null) // the task a visit is for
  const [error, setError] = useState('')

  const domain = matchDomain(hostOf(target), data.settings.sites)
  const tries = useTries(domain)
  const pass = domain ? data.passes[domain] : null
  const open = Boolean(domain) && !data.gated.includes(domain) // not shut (any more): before the limit, or a new day
  const live = Boolean(pass) && pass.end > Date.now()

  useEffect(() => {
    document.title = domain ? `${siteName(domain)} - LivingOS` : 'LivingOS gate'
  }, [domain])

  // A pass started in another tab, the site isn't shut any more, or it came off the list: just go.
  useEffect(() => {
    if (target && !over && (!domain || open || live)) location.replace(target)
  }, [domain, open, live, over])

  if (!target) {
    return (
      <Card title="Nothing to open">
        <Back />
      </Card>
    )
  }
  // No site to gate, one that's open, or a live pass: the effect above forwards you. Render nothing meanwhile,
  // so a gate that loads during the instant a pass is starting doesn't count as a visit.
  if (!domain || !tries || (!over && (open || live))) return null

  const { tasks, timer, today } = data
  const nowMin = Math.floor((now - new Date(now).setHours(0, 0, 0, 0)) / 60000)
  const lock = lockedNow(tasks, today, nowMin)
  const common = { domain, data, nowMin, lock, youtube: domain === 'youtube.com', task: nowAndNext(tasks, timer, today, nowMin).now, onEmergency: () => setStep('emergency') }

  if (step === 'emergency') return <Emergency {...common} />
  if (lock && !over) return <Locked {...common} />
  if (step === 'fight') {
    return (
      <Fight
        {...common}
        {...fight}
        onLeave={(didLose) => {
          setLost(didLose)
          setStep('ask')
        }}
      />
    )
  }
  if (step === 'task') {
    return (
      <TaskWait
        {...common}
        chosen={chosen}
        onFail={() => {
          setError(`${siteName(domain)} didn't open. Try again.`)
          setStep('ask')
        }}
      />
    )
  }

  // On from the card. After a pass that ended, wanting back in is a new visit.
  function go(next) {
    if (over) send('gate:log', { field: 'visits' })
    setOver(false)
    setError('')
    setStep(next)
  }
  return (
    <Ask
      {...common}
      tries={tries}
      open={open}
      over={over}
      lost={lost}
      minutes={fight?.minutes}
      error={error}
      onFight={(minutes, again) => {
        setFight({ minutes, again })
        go('fight')
      }}
      onTask={(t) => {
        setChosen(t)
        go('task')
      }}
    />
  )
}
