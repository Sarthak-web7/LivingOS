import { useEffect, useRef } from 'react'
import { createRenderer } from './art/renderer.js'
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

// Fills the page with the fight. Calls onEnd({ won, reason, time, hitsTaken }) once.
export function BossFight({ difficulty, name, onEnd }) {
  const canvas = useRef(null)
  const ended = useRef(false)

  useEffect(() => {
    const el = canvas.current
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const game = createGame({ difficulty })
    const renderer = createRenderer(el, { reducedMotion })
    const sound = getSound()
    // Test builds only (vite build --mode test): lets the browser tests reach the game state.
    if (import.meta.env.MODE === 'test') window.__livingosBoss = game
    const held = new Set()
    const pressed = new Set()
    let frame = 0
    let last = 0
    let acc = 0

    const finish = (result) => {
      if (ended.current) return
      ended.current = true
      onEnd(result)
    }

    const resize = () => renderer.sizeTo(innerWidth, innerHeight, devicePixelRatio || 1)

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
      renderer.draw(game.state, events, dt, { name })

      // Hold on the last frames (the Warden breaking apart, or you falling), then the verdict.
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
    frame = requestAnimationFrame(loop)

    return () => {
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
