// What every gate screen shares: the URL it was opened with, the frame, the task ring and "Back".
import { useState } from 'react'
import { send } from '../shared/store.js'
import { Ring } from '../ui/Ring.jsx'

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

export const home = (route = '/') => chrome.runtime.getURL(`newtab.html#${route}`)

// Where "Back" goes: the task's first site, or LivingOS when it has none.
export const placeOf = (task) => (task?.sites?.[0] ? `https://${task.sites[0]}` : home('/'))

export const backLabel = (task) => (task ? `Back to ${task.title}` : 'Back to LivingOS')

export const words = (text) => text.trim().split(/\s+/).filter(Boolean).length

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The page around every gate screen. The glow says which side you're on: Daylight is still your
// work; Rose is the way in.
export function Frame({ tone = 'day', className = '', children }) {
  return <main className={`gate tone-${tone} ${className}`}>{children}</main>
}

// The ring with your current task inside; its lit ticks are today's limit, already used (or,
// on the pause, how far the pause has come).
export function TaskRing({ task, value, color = 'var(--rose)', label }) {
  return (
    <Ring size={232} value={value} color={color} label={label}>
      {task ? <span className="ring-task">{task.title}</span> : <span className="ring-none">Nothing planned right now</span>}
    </Ring>
  )
}

// "Back": logged as a turn back, then to the task's site. With `acknowledge`, "Urge passed. 3 today."
// shows for 0.6 s first (no animation, so the same under reduced motion).
export function useBack(day) {
  const [ack, setAck] = useState('')
  async function back(task, { acknowledge = false } = {}) {
    const count = (day?.gate?.back ?? 0) + 1
    await send('gate:log', { field: 'back' })
    const go = () => (location.href = placeOf(task))
    if (!acknowledge) return go()
    setAck(`Urge passed. ${count} today.`)
    setTimeout(go, 600)
  }
  return { ack, back }
}
