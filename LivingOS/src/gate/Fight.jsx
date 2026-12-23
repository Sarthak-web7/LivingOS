// A fight for a break: a 10-second countdown under the three bosses, a draw that lights up one of them with the
// odds of this break of the day (about 1.5 s), then the fight. Win: the break opens. Loss: back to the card,
// where "Fight again" comes straight to the draw. The draw is what spends a fight.
import { useEffect, useRef, useState } from 'react'
import { bustOf, loadArt } from '../boss/art.js'
import { BossFight } from '../boss/BossFight.jsx'
import { BOSSES } from '../boss/bosses.js'
import { readSoundPref } from '../boss/cues.js'
import { getSound } from '../boss/sound.js'
import { clock } from '../shared/format.js'
import { BOSS_KEYS, breakNo, drawBoss, fightLine, oddsFor, revealSteps } from '../shared/gateFlow.js'
import { goalText } from '../shared/goal.js'
import { siteName } from '../shared/sites.js'
import { send } from '../shared/store.js'
import { worthLine } from '../shared/worth.js'
import { Back, Card, reducedMotion, target, useCountdown } from './parts.jsx'
import { spendTry } from './tries.js'

const DRAWN_FIELD = { easy: 'drawnEasy', medium: 'drawnMedium', hard: 'drawnHard' }

// `onLeave(lost)` goes back to the card: after a loss, or when there was no fight left to spend.
export function Fight({ domain, data, task, minutes, again, onLeave }) {
  const { settings, day, today, worth } = data
  const [phase, setPhase] = useState(again ? 'draw' : 'count') // count | draw | reveal | fight | won | stuck
  const [boss, setBoss] = useState(null)
  const [lit, setLit] = useState(null) // the boss the draw's highlight is on
  const [time, setTime] = useState(0)
  const drawing = useRef(false)
  const [line] = useState(() => fightLine({ goal: goalText(settings, today), instead: settings.instead, worthLine: worthLine(worth, domain), visitNo: day.gate.visits }))
  const seconds = useCountdown(phase === 'count', () => setPhase('draw'))

  useEffect(() => {
    if (phase !== 'draw' || drawing.current) return
    drawing.current = true
    spendTry(domain, settings.attempts).then((spent) => {
      if (!spent) return onLeave(false)
      const key = drawBoss(oddsFor(breakNo(day), settings.bossLevel), Math.random())
      send('gate:log', { field: 'fights' })
      send('gate:log', { field: DRAWN_FIELD[key] })
      loadArt(key).catch(() => {}) // the reveal is long enough to have the fight's pictures ready
      setBoss(key)
      setPhase('reveal')
    })
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  // The reveal: the highlight steps across the bosses and slows onto the drawn one.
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

  // The win holds a moment, then the break opens. If it can't, trying again doesn't cost another fight.
  useEffect(() => {
    if (phase !== 'won') return
    const id = setTimeout(async () => {
      const r = await send('pass:start', { domain, minutes, method: 'boss' })
      if (r?.ok) location.replace(target)
      else setPhase('stuck')
    }, 1000)
    return () => clearTimeout(id)
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  function end(r) {
    send('gate:log', { field: r.won ? 'wins' : 'losses' })
    if (!r.won) return onLeave(true)
    setTime(r.time)
    setPhase('won')
  }

  if (phase === 'fight') {
    return (
      <div className="boss-stage">
        <BossFight boss={boss} onEnd={end} />
      </div>
    )
  }

  if (phase === 'won' || phase === 'stuck') {
    const site = siteName(domain)
    return (
      <Card picture={<Bosses lit={BOSS_KEYS.indexOf(boss)} />} title={`Won in ${clock(time)}`} line={phase === 'won' ? `Opening ${site}` : `${site} didn't open`}>
        {phase === 'stuck' && (
          <button className="pill gate-btn" onClick={() => setPhase('won')}>
            <span>Try again</span>
          </button>
        )}
      </Card>
    )
  }

  return (
    <Card picture={<Bosses lit={lit} />} title={phase === 'count' ? `Fight starts in ${seconds}` : lit === null ? '\u00a0' : BOSSES[BOSS_KEYS[lit]].name} line={phase === 'count' && line}>
      {phase === 'count' && <Back task={task} />}
    </Card>
  )
}

// The three bosses side by side, waiting in the dark; the one the draw is on comes out of it.
function Bosses({ lit }) {
  return BOSS_KEYS.map((key, i) => <img key={key} src={bustOf(key)} alt="" className={`gate-boss${lit === i ? ' lit' : ''}`} />)
}
