// Which frame of a fighter's sheet (sheets.js) shows right now, from the game's state (game.js).
// Pure, so it runs in Node for the tests. Each function gives { clip, k } for a move played once
// from 0 to 1, or { clip, t } for a loop, t in frames.
import { INTRO } from './game.js'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const FPS = { idle: 9, walk: 12, lunge: 18, run: 20, air: 10 }
const SLASHES = { side: 'slash', up: 'slashUp', down: 'slashDown' }
export const SWING = 0.3 // a slash's whole swing, its follow-through included

// How far through a timed mode the boss is: modeT counts up, timer counts down.
const through = (b) => (b.modeT + b.timer > 0 ? clamp(b.modeT / (b.modeT + Math.max(0, b.timer)), 0, 1) : 1)

export function bossPose(s, { walking = s.boss.walking } = {}) {
  const b = s.boss
  const loop = (clip, fps) => ({ clip, t: s.time * fps })
  if (b.mode === 'tell') return { clip: `tell_${b.attack}`, k: b.tellDur ? clamp(1 - b.timer / b.tellDur, 0, 1) : 1 }
  if (b.mode === 'act') {
    if (b.attack === 'lunge') return loop('act_lunge', FPS.lunge)
    if (b.attack === 'slam') return { clip: 'act_slam', k: b.data.air ? clamp(b.modeT / b.data.air, 0, 1) : 0 }
    if (b.attack === 'sweep') return { clip: 'act_sweep', k: clamp((b.data.t ?? 0) / 0.14, 0, 1) }
    // The rest act in an instant or hold still: the weapon planted, or the throw just leaving the hand.
    return b.attack === 'pillars' ? { clip: 'tell_pillars', k: 1 } : { clip: `recover_${b.attack}`, k: 0 }
  }
  if (b.mode === 'recover') return { clip: `recover_${b.attack}`, k: through(b) }
  if (b.mode === 'roar') return { clip: 'roar', k: through(b) }
  if (b.mode === 'dying') return { clip: 'die', k: clamp(through(b) * 1.5, 0, 1) }
  return walking ? loop('walk', FPS.walk) : loop('idle', FPS.idle)
}

export function playerPose(s) {
  const p = s.player
  const loop = (clip, fps) => ({ clip, t: s.time * fps })
  if (p.hp <= 0) return { clip: 'die', k: clamp(s.ending / 0.6, 0, 1) }
  if (p.dash > 0) return loop('dash', FPS.air)
  if (p.inv > 0.85 && p.inv <= 1.1) return { clip: 'hurt', k: 0 }
  if (p.atkT < SWING) return { clip: SLASHES[p.atkDir], k: p.atkT / SWING }
  if (!p.ground) return p.vy < 0 ? { clip: 'rise', k: clamp(1 + p.vy / 770, 0, 1) } : loop('fall', FPS.air)
  if (p.runT > 0) return { clip: 'run', t: p.runT * FPS.run }
  if (p.landT < 0.12) return { clip: 'land', k: p.landT / 0.12 }
  return loop('idle', FPS.idle * 0.8)
}

// The frame for a pose: [x, y, w, h, left, top]. A clip the sheet lacks falls back to idle.
export function frameOf(sheet, { clip, k, t = 0 }) {
  const c = sheet.clips[clip] ?? sheet.clips.idle
  const n = c.frames.length
  if (c.loop) return c.frames[((Math.floor(t) % n) + n) % n]
  return c.frames[Math.min(n - 1, Math.floor((k ?? 0) * n))]
}

// How solid the boss is: it fades in as the fight begins and out once it has fallen.
export function bossAlpha(s) {
  if (s.boss.mode === 'dying') return clamp(s.boss.timer / 0.5, 0, 1)
  return s.intro > 0 ? clamp(((INTRO - s.intro) / INTRO) * 2.5, 0, 1) : 1
}
