// What every gate screen shares: the URL it was opened with, the card, the site's icon, "Back" and the countdown.
import { useEffect, useState } from 'react'
import { PAUSE_SEC, pauseClock } from '../shared/gateFlow.js'
import { send } from '../shared/store.js'
import { Favicon } from '../ui/Favicon.jsx'

// gate.html?state=…&m=…#<the URL you were opening>. state: why the tab is here (expired, ended,
// gated, break); m: how the pass that just ended was opened (boss, task, emergency).
export const target = decodeTarget()
const params = new URLSearchParams(location.search)
export const urlState = params.get('state')
export const urlMethod = params.get('m')

function decodeTarget() {
  const raw = location.hash.slice(1)
  try {
    return new URL(raw).toString()
  } catch {
    return ''
  }
}

const home = () => chrome.runtime.getURL('newtab.html#/')

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The one card on every screen: a picture, a headline, a short line, then what you can press. The first three
// keep their height even when empty, so "Back" is in the same place from screen to screen.
export function Card({ picture, title, line, children }) {
  return (
    <main className="gate">
      <div className="gate-card">
        <div className="gate-pic">{picture}</div>
        <h1 className="gate-title num">{title}</h1>
        <div className="gate-line">{line}</div>
        <div className="gate-acts">{children}</div>
      </div>
    </main>
  )
}

export const SiteIcon = ({ domain }) => <Favicon domain={domain} size={56} />

// "Back": counted as a turn back, then to the task's first site, or LivingOS when it has none.
export function Back({ task }) {
  async function back() {
    await send('gate:log', { field: 'back' })
    location.href = task?.sites?.[0] ? `https://${task.sites[0]}` : home()
  }
  return (
    <button className="pill gate-btn" onClick={back}>
      <span>{task ? `Back to ${task.title}` : 'Back to LivingOS'}</span>
    </button>
  )
}

export function EmergencyLink({ onClick }) {
  return (
    <button className="link small" onClick={onClick}>
      This is an emergency
    </button>
  )
}

// The countdown: whole seconds left, counted only while the tab is showing, then `onDone` once.
export function useCountdown(running, onDone) {
  const [elapsed, setElapsed] = useState(0)
  const done = elapsed >= PAUSE_SEC
  useEffect(() => {
    if (!running) return
    // The clock is read here, not in a state updater: React can run an updater later, after the
    // next tick moved the clock on, which once made the 10 s take 20.
    const tick = pauseClock(performance.now())
    const id = setInterval(() => setElapsed(tick(performance.now(), document.visibilityState === 'visible')), 100)
    return () => clearInterval(id)
  }, [running])
  useEffect(() => {
    if (running && done) onDone()
  }, [running, done]) // eslint-disable-line react-hooks/exhaustive-deps
  return Math.max(1, Math.ceil(PAUSE_SEC - elapsed))
}
