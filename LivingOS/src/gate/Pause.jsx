// "I still want in": a 10-second pause that runs only while you're on this tab (hidden, it pauses,
// never restarts), and "What for?". On YouTube a task chip opens a task pass with no fight; a break,
// from the second of the day, first asks what you'll start with when you're back, then its length
// and Hold to draw. "Back" stays where it was on the card. What you said you'd do instead (setup, Settings)
// is there to read while the pause runs.
import { useEffect, useRef, useState } from 'react'
import { hm } from '../shared/format.js'
import { breakLengths, breakNo, defaultLength, PAUSE_SEC, pauseClock, setNextStep, taskChoices, taskPassMinutes, triesBackAt, triesUsed } from '../shared/gateFlow.js'
import { send } from '../shared/store.js'
import { HoldButton } from '../ui/HoldButton.jsx'
import { readTries } from './Draw.jsx'
import { backLabel, Frame, target, TaskRing, useBack, words } from './parts.jsx'

const NOTE_SEEN = 'livingos.pauseNoteSeen'
const BREAK = 'break'

export function Pause({ domain, youtube, data, task, nowMin, initialBreak, onDraw, onEmergency }) {
  const { settings, day, tasks, today } = data
  const elapsed = usePause()
  const done = elapsed >= PAUSE_SEC
  const [note] = useState(() => !localStorage.getItem(NOTE_SEEN))
  const chips = youtube ? taskChoices(tasks, task, today) : []
  const [choice, setChoice] = useState(initialBreak || !youtube ? BREAK : null) // BREAK or a task id
  const [error, setError] = useState('')
  const starting = useRef(false)
  const { ack, back } = useBack(day)

  useEffect(() => {
    if (note) localStorage.setItem(NOTE_SEEN, '1')
  }, [note])

  // A task chip, once the pause is done too: a task pass, no fight.
  useEffect(() => {
    if (!done || !choice || choice === BREAK || starting.current) return
    const chosen = chips.find((t) => t.id === choice)
    if (!chosen) return
    starting.current = true
    send('pass:start', { domain, method: 'task', taskId: chosen.id, minutes: taskPassMinutes(chosen, today, nowMin) }).then((r) => {
      if (r?.ok) return location.replace(target)
      starting.current = false
      setChoice(null)
      setError(r?.reason === 'locked' ? 'A locked block is on.' : 'That visit could not start. Try again.')
    })
  }, [done, choice]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Frame tone="day">
      <div className={`breathe ${done ? 'done' : ''}`}>
        <TaskRing task={task} value={elapsed / PAUSE_SEC} color="var(--daylight)" label={done ? 'Pause done' : 'Pausing'} />
      </div>
      <div className="gate-slot">
        {settings.instead.trim() && <p className="pause-instead">Instead: {settings.instead.trim()}</p>}
        {note && <p className="small muted pause-note">Runs while you're here.</p>}
        {youtube && (
          <>
            <p className="gate-for">What for?</p>
            <div className="gate-chips" role="radiogroup" aria-label="What for?">
              {chips.map((t) => (
                <button key={t.id} role="radio" aria-checked={choice === t.id} onClick={() => setChoice(t.id)}>
                  {t.title}
                </button>
              ))}
              <button role="radio" aria-checked={choice === BREAK} onClick={() => setChoice(BREAK)}>
                Just a break
              </button>
            </div>
          </>
        )}
        {error && <p className="small rose-c gate-error">{error}</p>}
      </div>
      <div className="gate-actions">
        {ack ? (
          <p className="gate-ack" role="status">
            {ack}
          </p>
        ) : (
          <button className="pill wide" onClick={() => back(task, { acknowledge: true })}>
            {backLabel(task)}
          </button>
        )}
      </div>
      {choice === BREAK && <BreakSteps domain={domain} settings={settings} day={day} today={today} task={task} done={done} onDraw={onDraw} onEmergency={onEmergency} />}
    </Frame>
  )
}

// Seconds of pause so far, counted only while the tab is visible.
function usePause() {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    // The clock is read here, not in a state updater: React can run an updater later, after the
    // next tick moved the clock on, which once made the 10 s pause take 20.
    const tick = pauseClock(performance.now())
    const id = setInterval(() => setElapsed(tick(performance.now(), document.visibilityState === 'visible')), 100)
    return () => clearInterval(id)
  }, [])
  return elapsed
}

function BreakSteps({ domain, settings, day, today, task, done, onDraw, onEmergency }) {
  const n = breakNo(day)
  const lengths = breakLengths(settings.passLengths, settings.breakMin, n)
  const [minutes, setMinutes] = useState(() => defaultLength(lengths, settings.breakMin))
  const [line, setLine] = useState('')
  const [tries, setTries] = useState(null)
  const needLine = n >= 2
  const ready = done && (!needLine || words(line) >= 3)

  useEffect(() => {
    readTries(domain).then(setTries)
  }, [domain])

  async function draw() {
    if (needLine && task) {
      const { nextSteps } = await chrome.storage.local.get('nextSteps')
      await chrome.storage.local.set({ nextSteps: setNextStep(nextSteps, today, task.id, line.trim()) })
    }
    onDraw(minutes)
  }

  if (tries === null) return <div className="break-steps" aria-hidden="true" />
  const left = settings.attempts - triesUsed(tries, Date.now())

  return (
    <div className="break-steps">
      {needLine && (
        <input
          className="field gate-line"
          value={line}
          onChange={(e) => setLine(e.target.value)}
          placeholder="When I'm back I'll start with…"
          aria-label="When I'm back I'll start with"
          spellCheck={false}
        />
      )}
      <div className="gate-lengths" role="radiogroup" aria-label="Break length">
        {lengths.map((m) => (
          <button key={m} role="radio" className="num" aria-checked={minutes === m} onClick={() => setMinutes(m)}>
            {m}m
          </button>
        ))}
      </div>
      {left > 0 ? (
        <HoldButton seconds={settings.holdSec} onComplete={draw} disabled={!ready} className="boss-hold">
          Hold to draw
        </HoldButton>
      ) : (
        <>
          <p className="muted small boss-none">No fights left. They're back at {hm(triesBackAt(tries))}.</p>
          <button className="link small" onClick={onEmergency}>
            This is an emergency
          </button>
        </>
      )}
    </div>
  )
}
