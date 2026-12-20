import { Swords } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BossFight } from '../boss/BossFight.jsx'
import { difficultyFor } from '../boss/game.js'
import { clock, plural } from '../shared/format.js'
import { send } from '../shared/store.js'
import { HoldButton } from '../ui/HoldButton.jsx'

// Attempts are counted per gate visit. A visit lasts until 20 minutes without a fight,
// so reloading the gate doesn't hand out fresh attempts.
const VISIT_MS = 20 * 60_000

async function readAttempts(domain) {
  const { attempts = {} } = await chrome.storage.session.get('attempts')
  const entry = attempts[domain]
  return entry && Date.now() - entry.at < VISIT_MS ? entry.used : 0
}

async function spendAttempt(domain) {
  const { attempts = {} } = await chrome.storage.session.get('attempts')
  const used = (await readAttempts(domain)) + 1
  attempts[domain] = { used, at: Date.now() }
  await chrome.storage.session.set({ attempts })
  return used
}

// G3's fight half, plus G4 (the fight), G5 (defeat) and G6 (pass earned).
export function BossSlot({ domain, minutes, passNo, settings, boss, leftMin, onFightChange, onWin }) {
  const [used, setUsed] = useState(null)
  const [phase, setPhase] = useState('ready') // ready | fight | lost | won
  const [result, setResult] = useState(null)
  const [round, setRound] = useState(0)
  const capped = Math.min(minutes, leftMin)
  const left = used === null ? null : settings.attempts - used

  useEffect(() => {
    readAttempts(domain).then(setUsed)
  }, [domain])

  // G5 and G6 hold for three seconds, then move on.
  useEffect(() => {
    if (phase !== 'lost' && phase !== 'won') return
    const id = setTimeout(() => {
      if (phase === 'won') onWin()
      else {
        setPhase('ready')
        setRound((r) => r + 1)
        onFightChange(false)
      }
    }, 3000)
    return () => clearTimeout(id)
  }, [phase, onFightChange, onWin])

  async function start() {
    setUsed(await spendAttempt(domain))
    send('gate:log', { field: 'fights' })
    onFightChange(true)
    setPhase('fight')
  }

  function end(r) {
    setResult(r)
    send('gate:log', { field: r.won ? 'wins' : 'losses' })
    setPhase(r.won ? 'won' : 'lost')
  }

  if (phase === 'fight') {
    return (
      <div className="boss-stage">
        <BossFight difficulty={difficultyFor({ minutes, passNo, level: settings.bossLevel })} name={boss.name} onEnd={end} />
      </div>
    )
  }

  if (phase === 'lost') {
    const why = { dead: 'Not yet.', time: 'Out of time.', left: 'You left the fight.' }[result.reason] ?? 'Not yet.'
    return (
      <div className="boss-stage boss-verdict" role="status">
        <h1 className="verdict-title">{why}</h1>
        <p className="num muted">{left > 0 ? `${plural(left, 'attempt')} left` : 'No attempts left. Only the wait.'}</p>
      </div>
    )
  }

  if (phase === 'won') {
    return (
      <div className="boss-stage boss-verdict" role="status">
        <p className="verdict-pre">Earned.</p>
        <h1 className="verdict-big num">{capped} minutes</h1>
        <p className="num muted">
          Beaten in {clock(result.time)}
          {result.hitsTaken === 0 ? ' · no hits' : ` · hit ${plural(result.hitsTaken, 'time')}`}
        </p>
      </div>
    )
  }

  if (used === null) return <div className="boss-card" aria-hidden="true" />

  return (
    <div className="boss-card">
      {left > 0 ? (
        <>
          <HoldButton
            key={round}
            seconds={settings.holdSec}
            onComplete={start}
            className="boss-hold"
            icon={<Swords size={18} strokeWidth={1.75} aria-hidden="true" />}
          >
            Hold to fight
          </HoldButton>
          <p className="boss-attempts num" aria-label={`${left} of ${settings.attempts} attempts left`}>
            {Array.from({ length: settings.attempts }, (_, i) => (
              <span key={i} className={i < left ? 'on' : ''} />
            ))}
          </p>
        </>
      ) : (
        <p className="muted small boss-none">No fights left. Wait it out.</p>
      )}
    </div>
  )
}
