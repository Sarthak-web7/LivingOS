import { useEffect, useRef } from 'react'
import { createArena } from './arena.js'
import { loadArt } from './art.js'
import { BOSSES } from './bosses.js'
import { playCues, writeSoundPref } from './cues.js'
import { createGame } from './game.js'
import { getSound } from './sound.js'

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyK: 'jump', KeyZ: 'jump',
  KeyJ: 'attack', KeyX: 'attack',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyC: 'dash',
}
const STEP = 1 / 120
const CONTROLS_SEEN = 'livingos.bossControlsSeen' // the controls show until a first fight ends

// Fills the page with the fight against `boss` ('easy' | 'medium' | 'hard'). It starts once its
// pictures are in. Calls onEnd({ won, reason, time, hitsTaken }) once.
export function BossFight({ boss, onEnd }) {
  const canvas = useRef(null)
  const ended = useRef(false)
  const { name, mote } = BOSSES[boss] ?? BOSSES.hard

  useEffect(() => {
    const el = canvas.current
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const showControls = !localStorage.getItem(CONTROLS_SEEN)
    const game = createGame({ boss })
    const arena = createArena(el, { reducedMotion })
    const sound = getSound()
    // Test builds only (vite build --mode test): lets the browser tests reach the game state.
    if (import.meta.env.MODE === 'test') window.__livingosBoss = game
    const held = new Set()
    const pressed = new Set()
    let frame = 0
    let live = true
    let last = 0
    let acc = 0

    const finish = (result) => {
      if (ended.current) return
      ended.current = true
      localStorage.setItem(CONTROLS_SEEN, '1')
      onEnd(result)
    }

    const resize = () => arena.sizeTo(innerWidth, innerHeight, devicePixelRatio || 1)

    function loop(t) {
      const dt = last ? Math.min((t - last) / 1000, 0.1) : 0
      last = t
      acc += dt
      const events = []
      while (acc >= STEP) {
        game.step(STEP, {
          left: held.has('left'),
          right: held.has('right'),
          up: held.has('up'),
          down: held.has('down'),
          jumpHeld: held.has('jump'),
          jumpPressed: pressed.has('jump'),
          attackPressed: pressed.has('attack'),
          dashPressed: pressed.has('dash'),
        })
        pressed.clear()
        acc -= STEP
        for (const e of game.drainEvents()) events.push(e)
      }
      playCues(sound, events, game.state)
      arena.draw(game.state, events, dt, { name, showControls })

      // Hold on the last frames (the boss fading, or you falling), then the verdict.
      const over = game.state.over
      if (over && game.state.ending > (over.won ? 1.2 : 1.4)) return finish(over)
      frame = requestAnimationFrame(loop)
    }

    const down = (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        const on = !sound.on
        if (on) sound.turnOn()
        else sound.turnOff()
        writeSoundPref(on)
        return
      }
      const action = KEYS[e.code]
      if (!action) return
      e.preventDefault()
      if (!e.repeat) pressed.add(action)
      held.add(action)
    }
    const up = (e) => {
      const action = KEYS[e.code]
      if (action) held.delete(action)
    }
    const click = (e) => {
      e.preventDefault()
      pressed.add('attack')
    }
    const blur = () => held.clear()
    // Leaving the tab ends the attempt.
    const hidden = () => {
      if (document.hidden && !game.state.over) finish({ won: false, reason: 'left', time: game.state.t, hitsTaken: game.state.player.hitsTaken })
    }

    resize()
    addEventListener('resize', resize)
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', blur)
    document.addEventListener('visibilitychange', hidden)
    el.addEventListener('pointerdown', click)
    el.focus()
    // Pictures that won't load don't cost you the break: the fight runs on plain blocks instead.
    loadArt(boss)
      .catch(() => null)
      .then((art) => {
        if (!live) return
        arena.use(art, mote)
        frame = requestAnimationFrame(loop)
      })

    return () => {
      live = false
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
      removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', hidden)
      el.removeEventListener('pointerdown', click)
    }
    // The fight is set up once per attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <canvas
      ref={canvas}
      className="boss-canvas"
      tabIndex={-1}
      aria-label={`Boss fight against ${name}. Arrow keys or A and D to move, Space to jump, J to attack, Shift to dash, M for sound.`}
    />
  )
}
