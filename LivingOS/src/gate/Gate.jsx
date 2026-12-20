import { Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { minToHm, hmToMin } from '../shared/dates.js'
import { clock } from '../shared/format.js'
import { distractedSeconds, send } from '../shared/store.js'
import { hostOf, matchDomain, siteName } from '../shared/sites.js'
import { nowAndNext } from '../shared/tasks.js'
import { Favicon } from '../ui/Favicon.jsx'
import { useData, useNow } from '../ui/hooks.js'
import { Ring } from '../ui/Ring.jsx'
import { bossName } from '../boss/names.js'
import { readSoundPref, writeSoundPref } from '../boss/cues.js'
import { getSound } from '../boss/sound.js'
import { BossSlot } from './BossSlot.jsx'

// The page a listed site is swapped for: gate.html?state=…#<the URL you were opening>
const target = decodeTarget()
const state = new URLSearchParams(location.search).get('state')

function decodeTarget() {
  const raw = location.hash.slice(1)
  try {
    return new URL(raw).toString()
  } catch {
    return ''
  }
}

const home = (route = '/') => chrome.runtime.getURL(`newtab.html#${route}`)

export function Gate() {
  const data = useData()
  useNow(1000)
  const [step, setStep] = useState(state === 'expired' || state === 'ended' ? 'over' : 'ask')

  const domain = data ? matchDomain(hostOf(target), data.settings.sites) : null
  const pass = domain ? data.passes[domain] : null

  useEffect(() => {
    document.title = domain ? `${siteName(domain)} · LivingOS` : 'LivingOS · Gate'
  }, [domain])

  // A pass started in another tab, or the site came off the list: just go.
  useEffect(() => {
    if (!data || !target || step === 'over') return
    if (!domain || (pass && pass.end > Date.now())) location.replace(target)
  }, [data, domain, pass, step])

  if (!data) return null
  if (!target) {
    return (
      <Frame>
        <h1 className="gate-q">Nothing to open.</h1>
        <div className="gate-actions">
          <a className="pill wide" href={home()}>Back to LivingOS</a>
        </div>
      </Frame>
    )
  }
  // No site to gate, or a live pass: the effect above forwards you. Render nothing meanwhile,
  // so a gate that loads during the instant a pass is starting doesn't count as a visit.
  if (!domain || (pass && pass.end > Date.now() && step !== 'over')) return null

  const { settings, day, tasks, focus, today } = data
  const usedMin = Math.floor(distractedSeconds(day) / 60)
  const leftMin = settings.budgetMin - usedMin
  const { now: task } = nowAndNext(tasks, focus, today)
  const backLabel = task ? `Back to ${task.title}` : 'Back to LivingOS'
  const passNo = day.gate.passes + 1

  const goBack = async () => {
    await send('gate:log', { field: 'back' })
    location.href = home(focus ? '/focus' : '/')
  }

  const boss = { name: bossName(task, passNo) }
  const used = Math.min(usedMin / settings.budgetMin, 1)
  const common = { domain, settings, backLabel, goBack, passNo, boss, used, usedMin }

  if (step === 'over') {
    return (
      <Frame {...common} tone="day">
        <SiteRing domain={domain} used={used} />
        <h1 className="gate-q">{state === 'ended' ? 'Pass ended.' : 'Time’s up.'}</h1>
        <div className="gate-actions">
          <button className="pill wide" onClick={goBack}>{backLabel}</button>
          <button className="link" onClick={() => setStep('ask')}>Another pass</button>
        </div>
      </Frame>
    )
  }

  if (leftMin <= 0 && step !== 'emergency') {
    return (
      <Frame {...common} tone="rose">
        <SiteRing domain={domain} used={1} />
        <h1 className="gate-q">Budget spent.</h1>
        <p className="gate-sub">Opens again tomorrow at {minToHm(hmToMin(settings.dayStart))}.</p>
        <div className="gate-actions">
          <button className="pill wide" onClick={goBack}>{backLabel}</button>
          <button className="link small" onClick={() => setStep('emergency')}>This is an emergency</button>
        </div>
      </Frame>
    )
  }

  if (step === 'emergency') return <Emergency {...common} />

  if (step === 'earn') return <Earn {...common} leftMin={leftMin} />

  return <Ask {...common} onIn={() => setStep('earn')} />
}

// The page around every gate screen. The glow says which side you're on: Daylight is still
// your work; Rose is the way in. A harder boss is the one thing worth a corner note.
function Frame({ children, passNo, tone = 'day', corner = true, side = null }) {
  return (
    <main className={`gate tone-${tone}`}>
      {side && <div className="gate-side">{side}</div>}
      {children}
      {corner && passNo > 1 && <p className="gate-corner num">Pass {passNo} today · harder boss</p>}
    </main>
  )
}

// The site's icon inside the ring; the lit ticks are today's budget, already spent.
function SiteRing({ domain, used }) {
  return (
    <Ring size={232} value={used} color="var(--rose)" label={`${Math.round(used * 100)}% of today's budget used`}>
      <span className="gate-tile">
        <Favicon domain={domain} size={36} />
      </span>
    </Ring>
  )
}

// G1: one question. The good choice is the white pill; the way in is a quiet link.
function Ask(props) {
  const { domain, settings, used, usedMin, backLabel, goBack, onIn } = props
  const logged = useRef(false)
  useEffect(() => {
    if (logged.current) return
    logged.current = true
    send('gate:log', { field: 'visits' })
  }, [])

  return (
    <Frame {...props} tone="day">
      <SiteRing domain={domain} used={used} />
      <p className="gate-site-line">
        {domain} · <span className="num">{usedMin} of {settings.budgetMin} min today</span>
      </p>
      <h1 className="gate-q">Do you really need this right now?</h1>
      <div className="gate-actions">
        <button className="pill wide" onClick={goBack}>{backLabel}</button>
        <button className="link" onClick={onIn}>I still want in</button>
      </div>
    </Frame>
  )
}

// G3: the wait fills the ring. Under it, how long, then the one other way in: hold to fight.
function Earn(props) {
  const { domain, settings, backLabel, goBack, leftMin, passNo, boss } = props
  const lengths = settings.passLengths
  const firstFit = lengths.find((m) => m <= leftMin) ?? lengths[0]
  const [minutes, setMinutes] = useState(lengths.includes(10) && 10 <= leftMin ? 10 : firstFit)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')
  const wait = useWait(settings.waitSec)
  const [fighting, setFighting] = useState(false)
  const [soundOn, setSoundOn] = useState(null)
  const fightingRef = useRef(false)
  const restartWait = wait.restart
  const onFightChange = useCallback(
    (f) => {
      setFighting(f)
      fightingRef.current = f
      const sound = getSound()
      if (f) {
        sound.setMusic('fight', 1)
        sound.intro()
      } else {
        restartWait()
        if (!document.hidden) sound.setMusic('wait')
        readSoundPref().then(setSoundOn) // M may have changed it during the fight
      }
    },
    [restartWait],
  )

  // The waiting-room music, unless sound is off. Hidden page: quiet. Leaving: all off.
  useEffect(() => {
    const sound = getSound()
    let live = true
    readSoundPref().then((on) => {
      if (!live) return
      setSoundOn(on)
      if (on) sound.turnOn()
      sound.setMusic('wait')
    })
    const onVisibility = () => {
      if (document.hidden) sound.setMusic('off')
      else if (!fightingRef.current) sound.setMusic('wait')
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', onVisibility)
      sound.turnOff()
    }
  }, [])

  function toggleSound() {
    const on = !soundOn
    const sound = getSound()
    setSoundOn(on)
    writeSoundPref(on)
    if (on) {
      sound.turnOn()
      sound.setMusic('wait')
    } else sound.turnOff()
  }
  const minutesRef = useRef(minutes)
  minutesRef.current = minutes
  const onWin = useCallback(() => open('boss'), []) // eslint-disable-line react-hooks/exhaustive-deps

  async function open(method) {
    setOpening(true)
    const result = await send('pass:start', { domain, minutes: minutesRef.current, method })
    if (result?.ok) {
      location.replace(target)
    } else {
      setOpening(false)
      setError(result?.reason === 'budget' ? 'Your budget ran out.' : 'The pass could not start. Try again.')
    }
  }

  const capped = Math.min(minutes, leftMin)
  const soundButton =
    soundOn === null || fighting ? null : (
      <button className="icon-btn" aria-pressed={soundOn} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'} title={soundOn ? 'Sound on' : 'Sound off'} onClick={toggleSound}>
        {soundOn ? <Volume2 size={16} strokeWidth={1.5} /> : <VolumeX size={16} strokeWidth={1.5} />}
      </button>
    )

  return (
    <Frame {...props} tone="rose" corner={!fighting} side={soundButton}>
      {!fighting && (
        <>
          <Ring
            size={340}
            value={1 - wait.left / settings.waitSec}
            color="var(--daylight)"
            className="gate-wait-ring"
            label={wait.done ? `${domain} is ready` : `${domain} opens in ${clock(wait.left)}`}
          >
            {wait.done ? (
              <>
                <span className="ring-label">Ready</span>
                <button className="pill ring-open" onClick={() => open('wait')} disabled={opening} autoFocus>
                  Open · {capped} min
                </button>
              </>
            ) : (
              <>
                <span className="ring-label">{siteName(domain)} opens in</span>
                <span className="ring-count num" aria-live="off">{clock(wait.left)}</span>
                <span className="ring-note">Stay on this tab</span>
              </>
            )}
          </Ring>

          <div className="gate-lengths" role="radiogroup" aria-label="Pass length">
            {lengths.map((m) => (
              <button
                key={m}
                role="radio"
                className="num"
                aria-checked={minutes === m}
                disabled={m > leftMin && m !== lengths[0]}
                onClick={() => setMinutes(m)}
              >
                {m}m
              </button>
            ))}
          </div>
        </>
      )}

      {(!wait.done || fighting) && (
        <BossSlot
          domain={domain}
          minutes={minutes}
          passNo={passNo}
          settings={settings}
          boss={boss}
          leftMin={leftMin}
          onFightChange={onFightChange}
          onWin={onWin}
        />
      )}

      {!fighting && (
        <>
          {error && <p className="small rose-c gate-error">{error}</p>}
          <button className="link gate-back" onClick={goBack}>{backLabel}</button>
        </>
      )}
    </Frame>
  )
}

// Counts down `seconds`; hiding the tab, minimizing or leaving the window restarts it.
function useWait(seconds) {
  const [end, setEnd] = useState(() => Date.now() + seconds * 1000)
  const [now, setNow] = useState(() => Date.now())
  const doneRef = useRef(false)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200)
    const reset = () => {
      if (!doneRef.current) setEnd(Date.now() + seconds * 1000)
    }
    const onVisibility = () => reset()
    document.addEventListener('visibilitychange', onVisibility)
    addEventListener('blur', reset)
    addEventListener('focus', reset)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
      removeEventListener('blur', reset)
      removeEventListener('focus', reset)
    }
  }, [seconds])

  const left = Math.max(0, Math.ceil((end - now) / 1000))
  const done = left === 0
  doneRef.current = done
  const restart = useCallback(() => {
    doneRef.current = false
    setEnd(Date.now() + seconds * 1000)
  }, [seconds])
  return { left, done, restart }
}

const SENTENCE = 'I am opening this site for an emergency and it will show up in my week.'

// G9: type a sentence exactly; the pass is five minutes and the entry is logged.
function Emergency(props) {
  const { domain, goBack, backLabel } = props
  const [text, setText] = useState('')
  const [opening, setOpening] = useState(false)
  const match = text === SENTENCE

  return (
    <Frame {...props} tone="rose">
      <h1 className="gate-q">Emergency exit</h1>
      <p className="gate-sub">Type this exactly. You get five minutes, and it's logged.</p>
      <p className="gate-sentence num">{SENTENCE}</p>
      <textarea
        className="field gate-type num"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        spellCheck={false}
        aria-label="Type the sentence"
        autoFocus
      />
      <div className="gate-actions">
        <button
          className="pill wide"
          disabled={!match || opening}
          onClick={async () => {
            setOpening(true)
            const r = await send('pass:start', { domain, minutes: 5, method: 'emergency' })
            if (r?.ok) location.replace(target)
            else setOpening(false)
          }}
        >
          Open {domain} · 5 min
        </button>
        <button className="link" onClick={goBack}>{backLabel}</button>
      </div>
    </Frame>
  )
}
