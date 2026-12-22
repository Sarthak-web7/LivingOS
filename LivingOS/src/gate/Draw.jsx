// The lucky draw and the fight. Each try draws one of three bosses with the odds of this break of
// the day, shows the draw for about 1.5 s, then the fight. Win: the break opens. Loss: back to Hold
// to draw while tries are left; with none left, they come back 20 minutes after the last fight.
import { useEffect, useRef, useState } from 'react'
import { BossFight } from '../boss/BossFight.jsx'
import { readSoundPref } from '../boss/cues.js'
import { getSound } from '../boss/sound.js'
import { clock, hm } from '../shared/format.js'
import { BOSS_KEYS, breakNo, drawBoss, oddsFor, revealSteps, triesBackAt, triesOf, triesUsed } from '../shared/gateFlow.js'
import { send } from '../shared/store.js'
import { HoldButton } from '../ui/HoldButton.jsx'
import { backLabel, Frame, reducedMotion, target, useBack } from './parts.jsx'

// Tries per visit, kept in session storage: { [domain]: { used, at } }.
export async function readTries(domain) {
  const { attempts } = await chrome.storage.session.get('attempts')
  return triesOf(attempts, domain)
}

// Spends a try. Returns the new entry, or null when none were left.
async function spendTry(domain, allowed) {
  const { attempts = {} } = await chrome.storage.session.get('attempts')
  const used = triesUsed(attempts[domain], Date.now())
  if (used >= allowed) return null
  attempts[domain] = { used: used + 1, at: Date.now() }
  await chrome.storage.session.set({ attempts })
  return attempts[domain]
}

const DRAWN_FIELD = { easy: 'drawnEasy', medium: 'drawnMedium', hard: 'drawnHard' }
const triesText = (n) => (n === 1 ? '1 try left.' : n > 1 ? `${n} tries left.` : 'No tries left.')

export function Draw({ domain, data, task, minutes, onEmergency }) {
  const { settings, day } = data
  const [phase, setPhase] = useState('start') // start | reveal | fight | won | lost | ready | none
  const [boss, setBoss] = useState(null)
  const [lit, setLit] = useState(null) // the shape the reveal's highlight is on
  const [result, setResult] = useState(null)
  const [tries, setTries] = useState(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)
  const first = useRef(false)
  const { back } = useBack(day)
  const left = tries ? settings.attempts - triesUsed(tries, Date.now()) : settings.attempts

  async function draw() {
    const entry = await spendTry(domain, settings.attempts)
    if (!entry) {
      setTries(await readTries(domain))
      return setPhase('none')
    }
    setTries(entry)
    const key = drawBoss(oddsFor(breakNo(day), settings.bossLevel), Math.random())
    send('gate:log', { field: 'fights' })
    send('gate:log', { field: DRAWN_FIELD[key] })
    setBoss(key)
    setPhase('reveal')
  }

  // The hold on the pause screen was the first draw.
  useEffect(() => {
    if (first.current) return
    first.current = true
    draw()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The reveal: the highlight steps across the shapes and slows onto the drawn one.
  useEffect(() => {
    if (phase !== 'reveal') return
    const timers = []
    if (reducedMotion()) {
      setLit(BOSS_KEYS.indexOf(boss))
      timers.push(setTimeout(() => setPhase('fight'), 900))
    } else {
      let at = 0
      for (const s of revealSteps(boss)) {
        at += s.ms
        timers.push(setTimeout(() => setLit(s.index), at))
      }
      timers.push(setTimeout(() => setPhase('fight'), at + 500))
    }
    return () => timers.forEach(clearTimeout)
  }, [phase, boss])

  // Fight music while the fight runs, if sound is on.
  useEffect(() => {
    if (phase !== 'fight') return
    const sound = getSound()
    readSoundPref().then((on) => {
      if (!on) return
      sound.turnOn()
      sound.setMusic('fight', 1)
      sound.intro()
    })
    return () => sound.turnOff()
  }, [phase])

  // The result holds a moment, then the break opens or the draw comes back.
  useEffect(() => {
    if (phase === 'won') {
      const id = setTimeout(async () => {
        const r = await send('pass:start', { domain, minutes, method: 'boss' })
        if (r?.ok) return location.replace(target)
        setError(r?.reason === 'locked' ? 'A locked block is on.' : 'The break could not start. Try again.')
        setPhase('ready')
      }, 1000)
      return () => clearTimeout(id)
    }
    if (phase === 'lost') {
      const id = setTimeout(() => {
        setRound((n) => n + 1)
        setPhase(left > 0 ? 'ready' : 'none')
      }, 1500)
      return () => clearTimeout(id)
    }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  function end(r) {
    setResult(r)
    send('gate:log', { field: r.won ? 'wins' : 'losses' })
    setPhase(r.won ? 'won' : 'lost')
  }

  if (phase === 'fight') {
    return (
      <div className="boss-stage">
        <BossFight boss={boss} onEnd={end} />
      </div>
    )
  }

  if (phase === 'won' || phase === 'lost') {
    return (
      <div className="boss-stage boss-verdict" role="status">
        <h1 className="verdict-title num">{phase === 'won' ? `Won in ${clock(result.time)}` : 'Lost this one.'}</h1>
        {phase === 'lost' && <p className="muted num">{triesText(left)}</p>}
      </div>
    )
  }

  return (
    <Frame tone="rose">
      <Shapes lit={lit} drawn={phase === 'reveal' ? null : BOSS_KEYS.indexOf(boss)} />
      {phase === 'ready' && (
        <div className="break-steps">
          <HoldButton key={round} seconds={settings.holdSec} onComplete={draw} className="boss-hold">
            Hold to draw
          </HoldButton>
          <p className="boss-attempts" aria-label={triesText(left)}>
            {Array.from({ length: settings.attempts }, (_, i) => (
              <span key={i} className={i < left ? 'on' : ''} />
            ))}
          </p>
        </div>
      )}
      {phase === 'none' && (
        <>
          <h1 className="gate-q">No fights left.</h1>
          <p className="gate-sub num">They're back at {tries ? hm(triesBackAt(tries)) : 'soon'}.</p>
        </>
      )}
      {error && <p className="small rose-c gate-error">{error}</p>}
      {(phase === 'ready' || phase === 'none') && (
        <div className="gate-actions">
          <button className="pill wide" onClick={() => back(task)}>
            {backLabel(task)}
          </button>
          {phase === 'none' && (
            <button className="link small" onClick={onEmergency}>
              This is an emergency
            </button>
          )}
        </div>
      )}
    </Frame>
  )
}

// The three bosses side by side: a square, a column and a diamond. `lit` is the one the draw's
// highlight is on; once drawn, the others fade.
function Shapes({ lit, drawn }) {
  return (
    <div className="draw-shapes" aria-label={drawn != null ? `Drawn: ${['Square', 'Column', 'Diamond'][drawn]}` : 'Drawing a boss'} role="img">
      {BOSS_KEYS.map((key, i) => (
        <span key={key} className={`draw-shape shape-${key}${lit === i ? ' lit' : ''}${drawn != null && drawn !== i ? ' out' : ''}`} />
      ))}
    </div>
  )
}
