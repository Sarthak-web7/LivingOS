// A practice fight against the easy boss, over setup: the first one shouldn't be when a break rides on it.
// Nothing is counted. Esc leaves.
import { lazy, Suspense, useEffect, useState } from 'react'
import { clock, plural } from '../../shared/format.js'

// Loaded only when asked for: the new tab never needs the game.
const BossFight = lazy(() => import('../../boss/BossFight.jsx').then((m) => ({ default: m.BossFight })))
const CONTROLS_SEEN = 'livingos.bossControlsSeen' // BossFight's: the controls show until a fight has ended

export function Practice({ tries, onClose }) {
  const [round, setRound] = useState(1)
  const [result, setResult] = useState(null)
  const [knewControls] = useState(() => localStorage.getItem(CONTROLS_SEEN))

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      onClose()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  // Fight music while it runs, if sound is on, as at the gate.
  useEffect(() => {
    if (result) return
    let sound = null
    let live = true
    Promise.all([import('../../boss/sound.js'), import('../../boss/cues.js').then((m) => m.readSoundPref())]).then(([{ getSound }, on]) => {
      if (!live || !on) return
      sound = getSound()
      sound.turnOn()
      sound.setMusic('fight', 1)
      sound.intro()
    })
    return () => {
      live = false
      sound?.turnOff()
    }
  }, [result, round])

  function end(r) {
    if (!knewControls) localStorage.removeItem(CONTROLS_SEEN) // the first real fight shows them again
    setResult(r)
  }

  return (
    <div className="su-fight" role="dialog" aria-modal="true" aria-label="Practice fight">
      {result ? (
        <div className="su-verdict">
          <h2 className="num">{result.won ? `Won in ${clock(result.time)}` : 'It got you'}</h2>
          <p className="muted">{result.won ? 'At the gate, that opens a break.' : `At the gate you get ${plural(tries, 'try', 'tries')} a visit.`}</p>
          <div className="su-verdict-acts">
            <button className="pill" autoFocus onClick={onClose}>
              Back to setup
            </button>
            <button
              className="pill quiet"
              onClick={() => {
                setResult(null)
                setRound(round + 1)
              }}
            >
              Fight again
            </button>
          </div>
        </div>
      ) : (
        <>
          <Suspense fallback={null}>
            <BossFight key={round} boss="easy" onEnd={end} />
          </Suspense>
          <button className="chip su-leave" onClick={onClose}>
            Leave <span className="kbd">Esc</span>
          </button>
        </>
      )}
    </div>
  )
}
