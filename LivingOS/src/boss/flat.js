// The simple look: a plain room, a small paper player and one plain shape for a boss, drawn flat and
// crisp from the game's state (game.js). The first engine (commit 6a6594e, src/boss/engine.js) is
// the reference. The world is 960 x 540, letterboxed into the window at the screen's resolution.
// Reduced motion: no screen shake and no flashes.
import { crouchOf, FLOOR, H, INTRO, LEFT, RIGHT, W } from './game.js'

const C = {
  ink: '#0B0B0C',
  graphite: '#151518',
  line: '#26262B',
  paper: '#EDEDED',
  ash: '#8A8A93',
  daylight: '#9DBDFF',
  rose: '#FF6B8A',
  white: '#FFFFFF',
}
const FONT = "'Inter Variable', 'Inter', system-ui, sans-serif"
const SHAPES = { square: { w: 92, h: 92 }, column: { w: 56, h: 150 }, diamond: { w: 104, h: 104 } }
const SQUASH = 0.3
const HINT = 'A D move     Space jump     J attack     Shift dash     W S aim'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Where the 960 x 540 world sits in a w x h window: its scale and top-left corner.
export function fitWorld(w, h) {
  if (w / W <= h / H) return { scale: w / W, x: 0, y: (h - (H * w) / W) / 2 }
  return { scale: h / H, x: (w - (W * h) / H) / 2, y: 0 }
}

// A shape's box at a crouch of 0 (standing) to 1 (deep): up to 30% shorter, a little wider.
export function shapeSize(shape, crouch) {
  const base = SHAPES[shape] ?? SHAPES.square
  const k = clamp(crouch, 0, 1)
  return { w: base.w * (1 + 0.15 * k), h: base.h * (1 - SQUASH * k) }
}

export function createFlatRenderer(canvas, { reducedMotion = false } = {}) {
  const g = canvas.getContext('2d')
  const v = { dpr: 1, fit: fitWorld(W, H), shake: 0, bits: [], t: 0 }

  function sizeTo(width, height, dpr = 1) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    v.dpr = dpr
    v.fit = fitWorld(width, height)
  }

  const shake = (a) => {
    if (!reducedMotion) v.shake = Math.max(v.shake, a)
  }

  // A few small squares on a hit; nothing more.
  function bits(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      v.bits.push({ x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 - 60, life: 0.35, color })
    }
  }

  function react(e, s) {
    if (e.type === 'hitBoss') {
      bits(e.x, e.y, C.paper, 4)
      shake(3)
    } else if (e.type === 'hurt') {
      bits(e.x, e.y, C.rose, 5)
      shake(6)
    } else if (e.type === 'impact' && e.attack === 'slam') shake(5)
    else if (e.type === 'pillarsUp') shake(3)
    else if (e.type === 'roar') shake(7)
    else if (e.type === 'finalBlow') {
      bits(s.boss.x, FLOOR - 60, C.paper, 8)
      shake(7)
    }
  }

  const rect = (x, y, w, h, color, r = 0) => {
    g.fillStyle = color
    g.beginPath()
    g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
    g.fill()
  }

  function room() {
    g.fillStyle = C.line
    g.fillRect(LEFT, FLOOR, RIGHT - LEFT, 2)
    g.fillRect(LEFT - 2, FLOOR - 260, 2, 262)
    g.fillRect(RIGHT, FLOOR - 260, 2, 262)
  }

  // Warnings blink unless motion is reduced, then they hold steady.
  const blink = (speed) => (reducedMotion ? 0.6 : 0.35 + 0.4 * (Math.sin(v.t * speed) * 0.5 + 0.5))

  function hazards(s) {
    for (const m of s.marks) {
      g.globalAlpha = blink(30)
      rect(m.x, FLOOR - 3, m.w, 3, C.daylight)
    }
    for (const pl of s.pillars) {
      if (pl.warn > 0) {
        g.globalAlpha = blink(28)
        rect(pl.x, FLOOR - 4, pl.w, 4, C.daylight)
        g.globalAlpha = 0.07
        rect(pl.x, FLOOR - 200, pl.w, 200, C.daylight)
      } else {
        g.globalAlpha = 1
        const height = 200 * pl.up
        rect(pl.x, FLOOR - height, pl.w, height, C.rose, 4)
      }
    }
    for (const r of s.rain) {
      if (r.warn <= 0) continue
      g.globalAlpha = blink(28)
      rect(r.x - r.w / 2, FLOOR - 4, r.w, 4, C.daylight)
      g.globalAlpha = 0.07
      rect(r.x - r.w / 2, 0, r.w, FLOOR, C.daylight)
    }
    g.globalAlpha = 1
    for (const w of s.waves) if (w.delay <= 0) rect(w.x - 11, FLOOR - 30, 22, 30, C.rose, 4)
  }

  function falling(s) {
    for (const r of s.rain) if (r.warn <= 0) rect(r.x - 14, r.y - 14, 28, 28, C.rose, 3)
    for (const o of s.shots) {
      g.fillStyle = C.rose
      g.beginPath()
      g.arc(o.x, o.y, o.r, 0, Math.PI * 2)
      g.fill()
    }
  }

  function boss(s, shape) {
    const b = s.boss
    let alpha = 1
    if (b.mode === 'dying') alpha = clamp(b.timer / 1.4, 0, 1)
    if (s.intro > 0) alpha = clamp(1 - s.intro / INTRO + 0.4, 0, 1)
    if (alpha <= 0) return
    const { w, h } = shapeSize(shape, crouchOf(b))
    const telling = b.mode === 'tell'
    const angry = telling || b.mode === 'roar' || (b.mode === 'act' && b.attack !== 'pillars' && b.attack !== 'rain')
    const flash = b.flash > 0 && !reducedMotion
    const fill = flash ? C.white : telling ? C.rose : C.paper
    const edge = angry ? C.rose : C.ash
    g.globalAlpha = alpha
    g.fillStyle = fill
    g.strokeStyle = edge
    g.lineWidth = 2
    g.beginPath()
    if (shape === 'diamond') {
      // A square turned 45 degrees: its corners on a circle of half the diagonal.
      const r = (Math.SQRT2 * w) / 2
      const rh = (Math.SQRT2 * h) / 2
      const cy = b.y - rh
      g.moveTo(b.x, cy - rh)
      g.lineTo(b.x + r, cy)
      g.lineTo(b.x, cy + rh)
      g.lineTo(b.x - r, cy)
      g.closePath()
    } else {
      g.roundRect(b.x - w / 2, b.y - h, w, h, 6)
    }
    g.fill()
    g.stroke()
    // A notch on the side it faces.
    const top = shape === 'diamond' ? b.y - Math.SQRT2 * h : b.y - h
    const eyeY = top + (shape === 'diamond' ? (Math.SQRT2 * h) / 2 - 3 : Math.min(22, h / 3))
    rect(b.x + b.face * 10 - (b.face < 0 ? 14 : 0), eyeY, 14, 4, angry && !telling ? C.rose : C.ink)
    g.globalAlpha = 1
    if (b.mode === 'roar') {
      g.strokeStyle = C.rose
      g.globalAlpha = 0.5 * clamp(b.timer / 1.1, 0, 1)
      g.lineWidth = 2
      g.beginPath()
      g.arc(b.x, b.y - h / 2, 60 + (1.1 - b.timer) * 260, 0, Math.PI * 2)
      g.stroke()
      g.globalAlpha = 1
    }
  }

  function player(s) {
    const p = s.player
    for (const t of p.trail) {
      g.globalAlpha = clamp(t.life * 2.2, 0, 1) * 0.6
      rect(t.x - p.w / 2, t.y - p.h, p.w, p.h, C.daylight, 4)
    }
    g.globalAlpha = 1
    if (s.over && !s.over.won) g.globalAlpha = clamp(1 - s.ending / 0.8, 0, 1)
    // Just hit: it blinks, or under reduced motion shows faint.
    if (p.inv > 0 && p.inv < 5 && p.hp > 0) {
      if (reducedMotion) g.globalAlpha *= 0.5
      else if (Math.floor(p.inv * 14) % 2 === 0) g.globalAlpha = 0
    }
    rect(p.x - p.w / 2, p.y - p.h, p.w, p.h, C.paper, 4)
    rect(p.face > 0 ? p.x + 1 : p.x - 8, p.y - p.h + 7, 7, 3, C.ink)
    if (p.atk > 0) {
      const k = Math.min(1, 1 - p.atk / 0.12 + 0.4)
      const cx = p.x
      const cy = p.y - p.h / 2
      g.strokeStyle = C.daylight
      g.lineWidth = 3
      g.lineCap = 'round'
      g.beginPath()
      if (p.atkDir === 'up') g.arc(cx, cy - 10, 44, Math.PI + 0.5, Math.PI + 0.5 + (Math.PI - 1) * k)
      else if (p.atkDir === 'down') g.arc(cx, cy + 10, 44, 0.5, 0.5 + (Math.PI - 1) * k)
      else {
        const a0 = p.face > 0 ? -1.1 : Math.PI + 1.1
        const a1 = p.face > 0 ? 1.1 : Math.PI - 1.1
        g.arc(cx + p.face * 8, cy, 44, a0, a0 + (a1 - a0) * k, p.face < 0)
      }
      g.stroke()
    }
    g.globalAlpha = 1
  }

  function drawBits(dt) {
    for (const q of v.bits) {
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.vy += 600 * dt
      q.life -= dt
      g.globalAlpha = clamp(q.life * 3, 0, 1)
      g.fillStyle = q.color
      g.fillRect(q.x - 2, q.y - 2, 4, 4)
    }
    g.globalAlpha = 1
    v.bits = v.bits.filter((q) => q.life > 0)
  }

  function hud(s, name, showControls) {
    const b = s.boss
    const p = s.player
    g.textBaseline = 'alphabetic'
    if (s.intro > 0) {
      // The name card while the fight gets ready.
      g.globalAlpha = clamp(Math.sin((1 - s.intro / INTRO) * Math.PI) * 2, 0, 1)
      g.fillStyle = C.paper
      g.textAlign = 'center'
      g.font = `600 30px ${FONT}`
      g.fillText(name, W / 2, H / 2 - 40)
      g.globalAlpha = 1
      return
    }
    g.font = `500 13px ${FONT}`
    g.fillStyle = C.paper
    g.textAlign = 'left'
    g.fillText(name, 160, 40)
    g.fillStyle = C.line
    g.fillRect(160, 50, W - 320, 3)
    g.fillStyle = C.paper
    g.fillRect(160, 50, (W - 320) * Math.max(0, b.hp / b.maxHp), 3)
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.arc(46 + i * 18, 44, 5, 0, Math.PI * 2)
      if (i < p.hp) {
        g.fillStyle = C.daylight
        g.fill()
      } else {
        g.strokeStyle = C.line
        g.lineWidth = 1.5
        g.stroke()
      }
    }
    const left = Math.max(0, Math.ceil(s.limit - s.t))
    g.textAlign = 'right'
    g.fillStyle = s.limit - s.t < 20 ? C.rose : C.ash
    g.font = `500 13px ${FONT}`
    g.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W - 40, 48)
    if (showControls && s.t < 3.5 && !s.over) {
      g.globalAlpha = s.t < 3 ? 1 : (3.5 - s.t) * 2
      g.textAlign = 'center'
      g.fillStyle = C.ash
      g.font = `500 12px ${FONT}`
      g.fillText(HINT, W / 2, H - 24)
      g.globalAlpha = 1
    }
  }

  function draw(s, events, dt, { name = '', shape = 'square', showControls = false } = {}) {
    v.t += dt
    for (const e of events) react(e, s)
    v.shake *= Math.pow(0.002, dt)
    if (v.shake < 0.2) v.shake = 0
    const k = v.dpr * v.fit.scale
    const ox = v.dpr * v.fit.x
    const oy = v.dpr * v.fit.y
    const sx = v.shake ? (Math.random() * 2 - 1) * v.shake : 0
    const sy = v.shake ? (Math.random() * 2 - 1) * v.shake * 0.7 : 0

    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.fillStyle = C.graphite
    g.fillRect(0, 0, canvas.width, canvas.height)

    g.setTransform(k, 0, 0, k, ox + sx * k, oy + sy * k)
    room()
    hazards(s)
    boss(s, shape)
    player(s)
    falling(s)
    drawBits(dt)

    g.setTransform(k, 0, 0, k, ox, oy)
    hud(s, name, showControls)
  }

  return { sizeTo, draw }
}
