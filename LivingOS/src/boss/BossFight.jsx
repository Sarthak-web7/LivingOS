import { useEffect, useRef } from 'react'
import { createGame, H, W } from './engine.js'
import { createSound } from './sound.js'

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
    const ctx = el.getContext('2d')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const sound = createSound()
    const game = createGame({ difficulty, reducedMotion, sound })
    // Test builds only (vite build --mode test): lets the browser tests reach the game state.
    if (import.meta.env.MODE === 'test') window.__livingosBoss = game
    const held = new Set()
    const pressed = new Set()
    let frame = 0
    let last = 0
    let acc = 0
    let view = { scale: 1, x: 0, y: 0, dpr: 1 }

    const finish = (result) => {
      if (ended.current) return
      ended.current = true
      onEnd(result)
    }

    function resize() {
      const dpr = devicePixelRatio || 1
      const w = innerWidth
      const h = innerHeight
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      const scale = Math.min(w / W, h / H)
      view = { scale, x: (w - W * scale) / 2, y: (h - H * scale) / 2, dpr }
    }

    function loop(t) {
      const dt = last ? Math.min((t - last) / 1000, 0.1) : 0
      last = t
      acc += dt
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
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#0B0B0C'
      ctx.fillRect(0, 0, el.width, el.height)
      ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.x * view.dpr, view.y * view.dpr)
      game.render(ctx, { name })

      const over = game.state.over
      if (over && game.state.ending > (over.won ? 0.2 : 0.7)) return finish(over)
      frame = requestAnimationFrame(loop)
    }

    const down = (e) => {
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
      sound.close()
    }
    // The fight is set up once per attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <canvas ref={canvas} className="boss-canvas" tabIndex={-1} aria-label={`Boss fight against ${name}. Arrow keys or A and D to move, Space to jump, J to attack, Shift to dash.`} />
}
