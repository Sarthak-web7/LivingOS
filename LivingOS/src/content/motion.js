// The island's motion rules, kept pure so they can be tested: the spring its shape moves on, how the
// minutes roll, which changes are a morph rather than an update, and where a move glides from.

const FRAME_MS = 16 // one point of the curve per frame
const SETTLED = 0.002 // a spring this close to its end has stopped, to the eye

// Where a spring is at `t` seconds: SwiftUI's model, where `duration` is how long it feels and `bounce`
// how far it overshoots (0 none, 0.3 a clear bounce).
function springAt(t, bounce, duration) {
  const w = (2 * Math.PI) / duration
  const zeta = 1 - bounce
  if (zeta >= 1) return 1 - Math.exp(-w * t) * (1 + w * t)
  const wd = w * Math.sqrt(1 - zeta * zeta)
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t))
}

// A spring as a CSS linear() easing, and how long it runs (`ms`) until it settles. `duration` is in ms.
export function spring({ bounce = 0, duration = 500 }) {
  const secs = duration / 1000
  let last = 0
  for (let t = 0; t <= secs * 4; t += 0.004) {
    if (Math.abs(1 - springAt(t, bounce, secs)) > SETTLED) last = t
  }
  const ms = Math.ceil((last * 1000 + 4) / FRAME_MS) * FRAME_MS
  const n = ms / FRAME_MS
  const points = [0]
  for (let i = 1; i < n; i++) points.push(Math.round(springAt((i * ms) / n / 1000, bounce, secs) * 10_000) / 10_000)
  points.push(1)
  return { easing: `linear(${points.join(', ')})`, ms }
}

// How the minutes roll from `from` to `to`: each character of `to`, lined up from the right (so the m
// stays put as 9m becomes 10m), with `was` the one it replaces ('' for a new one), or null if it stays.
export function rollPlan(from, to) {
  return [...to].map((ch, i) => {
    if (from == null) return { ch, was: null }
    const j = from.length - to.length + i
    const was = j >= 0 ? from[j] : ''
    return { ch, was: was === ch ? null : was }
  })
}

// What makes the island a different thing to look at: its shape, the task and its mode, the question or
// heads-up on show, the review card. Two views with the same form differ only in their numbers, so
// the island updates in place; a new form morphs.
export function islandForm({ shape, view, ask = null, note = null, reviewing = false }) {
  return JSON.stringify([shape, view?.mode ?? null, view?.taskId ?? null, ask?.id ?? null, ask?.kind ?? null, note?.id ?? null, Boolean(reviewing)])
}

// How far the island moved, at the corner it now sits in (`spot`, e.g. 'br'): where to glide in from.
// Null when there's nothing to come from, or the corner stayed put.
export function glideFrom(was, now, spot) {
  if (!was || was.right - was.left <= 0) return null
  const x = (r) => (spot[1] === 'l' ? r.left : r.right)
  const y = (r) => (spot[0] === 't' ? r.top : r.bottom)
  const dx = x(was) - x(now)
  const dy = y(was) - y(now)
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return null
  return { dx, dy }
}
