import { useCallback, useEffect, useRef, useState } from 'react'
import { daysUntil, minToHm, hmToMin } from '../shared/dates.js'
import { clock, plural } from '../shared/format.js'
import { distractedSeconds, send } from '../shared/store.js'
import { hostOf, matchDomain, siteName } from '../shared/sites.js'
import { nextDeadline, nowAndNext } from '../shared/tasks.js'
import { DayLine } from '../ui/DayLine.jsx'
import { Favicon } from '../ui/Favicon.jsx'
import { useData, useNow } from '../ui/hooks.js'
import { bossName, bossTaunt } from '../boss/names.js'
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
  const now = useNow(1000)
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
        <a className="pill wide" href={home()}>Back to LivingOS</a>
      </Frame>
    )
  }
  // No site to gate, or a live pass: the effect above forwards you. Render nothing meanwhile,
  // so a gate that loads during the instant a pass is starting doesn't count as a visit.
  if (!domain || (pass && pass.end > Date.now() && step !== 'over')) return null

  const { settings, day, tasks, focus, today } = data
  const usedMin = Math.floor(distractedSeconds(day) / 60)
  const leftMin = settings.budgetMin - usedMin
  const { now: task, open } = nowAndNext(tasks, focus, today)
  const backLabel = task ? `Back to ${task.title}` : 'Back to LivingOS'
  const passNo = day.gate.passes + 1

  const goBack = async () => {
    await send('gate:log', { field: 'back' })
    location.href = home(focus ? '/focus' : '/')
  }

  const deadline = nextDeadline(tasks, today)
  const context = [
    open.length ? `${plural(open.length, 'task')} left` : null,
    deadline ? `${deadline.title} ${dueWords(daysUntil(deadline.due, today))}` : null,
    `${usedMin} of ${settings.budgetMin} min`,
  ].filter(Boolean)

  const boss = {
    name: bossName(task, passNo),
    taunt: bossTaunt({ task, deadline, openCount: open.length, usedMin, budgetMin: settings.budgetMin, passNo, today }),
  }
  const common = { domain, settings, day, focus, now, context, backLabel, goBack, passNo, boss }

  if (step === 'over') {
    return (
      <Frame {...common} corner>
        <h1 className="gate-q">{state === 'ended' ? 'Pass ended.' : 'Time’s up.'}</h1>
        <p className="gate-context mono">{context.join(' · ')}</p>
        <DayLine day={day} settings={settings} focus={focus} now={now} className="gate-dayline" />
        <div className="gate-actions">
          <button className="pill wide" onClick={goBack}>{backLabel}</button>
          <button className="link" onClick={() => setStep('ask')}>Another pass</button>
        </div>
      </Frame>
    )
  }

  if (leftMin <= 0 && step !== 'emergency') {
    return (
      <Frame {...common}>
        <h1 className="gate-q">Budget spent.</h1>
        <p className="gate-context mono">
          {usedMin} of {settings.budgetMin} min used. Opens tomorrow at {minToHm(hmToMin(settings.dayStart))}.
        </p>
        <DayLine day={day} settings={settings} focus={focus} now={now} className="gate-dayline" />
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

function dueWords(d) {
  if (d <= 0) return 'due today'
  if (d === 1) return 'due tomorrow'
  return `due in ${d} days`
}

function Frame({ domain, children, passNo, corner = true }) {
  return (
    <main className="gate">
      {domain && (
        <div className="gate-site">
          <Favicon domain={domain} size={20} />
          <span>{domain}</span>
        </div>
      )}
      {children}
      {corner && passNo && (
        <p className="gate-corner mono">
          Pass {passNo} today{passNo > 1 ? ' · harder boss' : ''}
        </p>
      )}
    </main>
  )
}

// G1: one question, the good choice as the white pill, the way in as a quiet link.
function Ask(props) {
  const { day, settings, focus, now, context, backLabel, goBack, onIn } = props
  const logged = useRef(false)
  useEffect(() => {
    if (logged.current) return
    logged.current = true
    send('gate:log', { field: 'visits' })
  }, [])

  return (
    <Frame {...props}>
      <h1 className="gate-q">Do you really need this right now?</h1>
      <p className="gate-context mono">{context.join(' · ')}</p>
      <DayLine day={day} settings={settings} focus={focus} now={now} className="gate-dayline" />
      <div className="gate-actions">
        <button className="pill wide" onClick={goBack}>{backLabel}</button>
        <button className="link" onClick={onIn}>I still want in</button>
      </div>
    </Frame>
  )
}

// G3: pick a length, then hold to fight or wait without leaving the tab.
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

  return (
    <Frame {...props} corner={!fighting}>
      {!fighting && (
        <div className="gate-lengths">
          <span className="muted">How long?</span>
          {lengths.map((m) => (
            <button
              key={m}
              className="chip mono"
              aria-pressed={minutes === m}
              disabled={m > leftMin && m !== lengths[0]}
              onClick={() => setMinutes(m)}
            >
              {m}m
            </button>
          ))}
        </div>
      )}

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

      {!fighting && (
        <div className="gate-wait">
          {wait.done ? (
            <button className="pill wide" onClick={() => open('wait')} disabled={opening}>
              Open {domain} · {capped} min
            </button>
          ) : (
            <>
              <p className="gate-wait-line">
                or wait <span className="mono">{clock(wait.left)}</span>
              </p>
              <p className="small muted">Leaving this tab restarts the wait at {clock(settings.waitSec)}.</p>
            </>
          )}
          {soundOn !== null && (
            <button className="link small gate-sound" aria-pressed={soundOn} onClick={toggleSound}>
              Sound {soundOn ? 'on' : 'off'}
            </button>
          )}
          {error && <p className="small rose-c">{error}</p>}
          <button className="link" onClick={goBack}>{backLabel}</button>
        </div>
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
    <Frame {...props}>
      <h1 className="gate-q">Emergency exit</h1>
      <p className="gate-context">Type this exactly. You get five minutes, and it's logged.</p>
      <p className="gate-sentence mono">{SENTENCE}</p>
      <textarea
        className="field gate-type mono"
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
