// Turns the fight's events into sounds, and remembers whether sound is on.
import { LEFT, RIGHT, W } from './game.js'

const pan = (x) => (x / W - 0.5) * 1.4
const TELLS = { lunge: 'lungeTell', slam: 'slamTell', volley: 'volleyTell', sweep: 'sweepTell', pillars: 'pillarCharge', rain: 'rainWarn' }
const ACTS = { lunge: 'lunge', slam: 'leap', volley: 'volleyLaunch', sweep: 'sweep', pillars: 'pillarErupt', rain: 'rainFall' }
const SLASHES = { side: 'slash', up: 'slashUp', down: 'slashDown' }

// What each fight's cues remember between frames: the run cycle, a dash ending, the
// Warden's breathing and the clock's ratchet.
const memo = new WeakMap()

// Plays the sounds for this frame's events. `state` is the game state they came from.
export function playCues(engine, events, state) {
  let m = memo.get(state)
  if (!m) memo.set(state, (m = { step: -1, dashing: false, breath: state.time, ratchet: null }))
  const p = state.player
  const b = state.boss
  const play = (name, o = {}) => engine.play(name, o)
  const at = (x) => ({ pan: pan(x) })

  for (const e of events) {
    switch (e.type) {
      case 'slash':
        play(SLASHES[e.dir] || 'slash', at(e.x))
        break
      case 'hitBoss':
      case 'cut':
      case 'jump':
      case 'dash':
      case 'pogo':
      case 'bossStep':
        play(e.type, at(e.x ?? p.x))
        break
      case 'hurt':
        play('hurt', at(e.x))
        break
      case 'land':
        play('land', { ...at(e.x), g: e.hard ? 1.2 : 0.8 })
        break
      case 'tell':
        play(TELLS[e.attack], e.attack === 'rain' ? { pans: state.rain.map((r) => pan(r.x)) } : at(e.x))
        if (e.attack === 'slam') play('markerPulse', at(state.marks[0]?.x ?? e.x))
        break
      case 'act': {
        const o = at(b.x)
        if (e.attack === 'volley') Object.assign(o, { n: state.shots.length || 3, pan2: pan(p.x) })
        if (e.attack === 'rain') o.pans = state.rain.map((r) => pan(r.x))
        play(ACTS[e.attack], o)
        break
      }
      case 'impact':
        if (e.attack === 'slam') play('slam', at(e.x))
        else play('bossStep', { ...at(e.x), g: 0.6 })
        break
      case 'wave':
        // one each way, sweeping toward the wall it runs at
        for (const [dir, wall] of [[-1, LEFT], [1, RIGHT]]) play('wave', { pan: pan(e.x + dir * 43), pan2: pan(wall), dur: Math.min(2, Math.abs(wall - e.x) / 480), g: 0.8 })
        break
      case 'rainHit':
        play('rainHit', { pans: (e.xs || []).map(pan) })
        break
      case 'recover':
        play('steam', at(e.x))
        break
      case 'roar':
        play('roar', at(e.x))
        play('shockwave', at(e.x))
        play('crack', { ...at(e.x), big: e.phase === 3 ? 1 : 0 })
        break
      case 'phase':
        engine.setPhase(e.phase)
        break
      case 'bossDown':
        play('kneel', at(e.x))
        break
      case 'win':
        play('shatter', at(b.x))
        play('flick', at(e.x))
        engine.setMusic('win')
        break
      case 'dead':
        play('fall', at(e.x))
        play('dissolve', at(e.x))
        engine.setMusic('lose')
        break
      case 'timeUp':
        engine.setMusic('lose')
        break
    }
  }

  // Footsteps from the run cycle, a skid when a dash ends on the ground.
  const step = p.runT > 0 ? Math.floor(p.runT / 0.25) : -1
  if (step >= 0 && step !== m.step) play('step', at(p.x))
  m.step = step
  if (m.dashing && p.dash <= 0 && p.ground) play('skid', at(p.x))
  m.dashing = p.dash > 0

  if (state.over || state.intro > 0) return
  // The Warden breathes while it waits; in Phase III you hear your heart.
  if (b.mode === 'idle' && state.time - m.breath > 2.4) {
    m.breath = state.time
    play('breath', { ...at(b.x), g: 0.8 })
    if (b.phase === 3) play('heartbeat', { g: 0.6 })
  }
  // The clock's ratchet, faster each phase.
  const tick = Math.floor(state.t * 0.9 * (b.phase === 1 ? 1 : b.phase === 2 ? 1.8 : 2.8))
  if (m.ratchet !== null && tick !== m.ratchet) play('ratchet', { g: 0.7 })
  m.ratchet = tick
}

// Sound is on unless the person turned it off. Kept apart from the settings, so saving
// settings never touches it.
const store = () => globalThis.chrome?.storage?.local

export async function readSoundPref() {
  const s = store()
  if (!s) return true
  const { sound } = await s.get('sound')
  return sound !== false
}

export async function writeSoundPref(on) {
  const s = store()
  if (s) await s.set({ sound: !!on })
}
