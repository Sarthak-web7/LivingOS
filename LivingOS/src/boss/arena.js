// Draws the fight from the game's state (game.js): the painted room, the two fighters from their
// sheets, and every danger. The world (W x H) is fitted into the window at the screen's
// resolution; the room's picture carries on, dark and blurred, past its edges.
//
// Colour means one thing here: pale blue marks where something is about to land, rose is what hurts.
// Reduced motion: no screen shake, no flashes, no drifting motes.
import { BOSSES } from './bosses.js'
import { FLOOR, H, INTRO, LEFT, RIGHT, W } from './game.js'
import { bossAlpha, bossPose, frameOf, playerPose } from './pose.js'

const C = {
  ink: '#07080C',
  paper: '#EDEDED',
  ash: '#B4B4BC',
  daylight: '#9DBDFF',
  rose: '#FF6B8A',
  hot: '#FFE3E8',
  white: '#FFFFFF',
}
const FONT = "'Inter Variable', 'Inter', system-ui, sans-serif"
const HINT = 'A D move     Space jump     J attack     Shift dash     W S aim'
const TAU = Math.PI * 2
const HUD = { w: 960, h: 540 } // the text's own grid, so its size doesn't change with the view

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Where the world sits in a w x h window: its scale and top-left corner.
export function fitWorld(w, h) {
  if (w / W <= h / H) return { scale: w / W, x: 0, y: (h - (H * w) / W) / 2 }
  return { scale: h / H, x: (w - (W * h) / H) / 2, y: 0 }
}

export function createArena(canvas, { reducedMotion = false } = {}) {
  const g = canvas.getContext('2d')
  const scratch = document.createElement('canvas')
  const sg = scratch.getContext('2d')
  const v = { dpr: 1, fit: fitWorld(W, H), art: null, room: null, mote: '#FFFFFF', shake: 0, bits: [], motes: [], t: 0, walked: 9 }

  for (let i = 0; i < 22 && !reducedMotion; i++) v.motes.push({ x: Math.random() * W, y: Math.random() * FLOOR, r: 0.7 + Math.random() * 1.3, p: Math.random() * TAU, s: 5 + Math.random() * 9 })

  function sizeTo(width, height, dpr = 1) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    v.dpr = dpr
    v.fit = fitWorld(width, height)
    paintRoom()
  }

  // `art` is what loadArt gives, or null: then plain blocks stand in, and the fight still plays.
  function use(art, mote = '#FFFFFF') {
    v.art = art
    v.mote = mote
    paintRoom()
  }

  // The room never changes during a fight, so it is painted once per window size.
  function paintRoom() {
    if (!v.art || !canvas.width) return
    const room = document.createElement('canvas')
    room.width = canvas.width
    room.height = canvas.height
    const r = room.getContext('2d')
    const back = v.art.back
    const k = v.dpr * v.fit.scale
    const [x, y, w, h] = [v.dpr * v.fit.x, v.dpr * v.fit.y, W * k, H * k]
    if (x > 1 || y > 1) {
      const c = Math.max(room.width / back.width, room.height / back.height) * 1.06
      r.filter = `blur(${Math.round(13 * k)}px) brightness(0.4)`
      r.drawImage(back, (room.width - back.width * c) / 2, (room.height - back.height * c) / 2, back.width * c, back.height * c)
      r.filter = 'none'
    }
    // The sharp picture, its edges feathered into the blurred one.
    const sharp = document.createElement('canvas')
    sharp.width = Math.ceil(w)
    sharp.height = Math.ceil(h)
    const s = sharp.getContext('2d')
    s.drawImage(back, 0, 0, w, h)
    s.globalCompositeOperation = 'destination-in'
    const fade = (x1, y1, at) => {
      const f = s.createLinearGradient(0, 0, x1, y1)
      f.addColorStop(0, 'transparent')
      f.addColorStop(at, '#000')
      f.addColorStop(1 - at, '#000')
      f.addColorStop(1, 'transparent')
      s.fillStyle = f
      s.fillRect(0, 0, w, h)
    }
    if (x > 1) fade(w, 0, 0.07)
    if (y > 1) fade(0, h, 0.07)
    r.drawImage(sharp, x, y)

    // Knock the room back so the fighters lead, most of all where they stand, and close it in at the walls.
    r.fillStyle = 'rgba(7, 8, 12, 0.34)'
    r.fillRect(0, 0, room.width, room.height)
    r.setTransform(k, 0, 0, k, x, y)
    const low = r.createLinearGradient(0, FLOOR - 160, 0, H)
    low.addColorStop(0, 'rgba(7, 8, 12, 0)')
    low.addColorStop(0.68, 'rgba(7, 8, 12, 0.3)')
    low.addColorStop(1, 'rgba(7, 8, 12, 0.66)')
    r.fillStyle = low
    r.fillRect(-W, FLOOR - 160, W * 3, H)
    for (const [from, to] of [[LEFT + 26, LEFT - 60], [RIGHT - 26, RIGHT + 60]]) {
      const wall = r.createLinearGradient(from, 0, to, 0)
      wall.addColorStop(0, 'rgba(7, 8, 12, 0)')
      wall.addColorStop(1, 'rgba(7, 8, 12, 0.78)')
      r.fillStyle = wall
      r.fillRect(from < W / 2 ? -W : from, -H, W + from, H * 3)
    }
    const line = r.createLinearGradient(LEFT, 0, RIGHT, 0)
    line.addColorStop(0, 'rgba(255, 255, 255, 0)')
    line.addColorStop(0.12, 'rgba(255, 255, 255, 0.2)')
    line.addColorStop(0.88, 'rgba(255, 255, 255, 0.2)')
    line.addColorStop(1, 'rgba(255, 255, 255, 0)')
    r.fillStyle = line
    r.fillRect(LEFT, FLOOR, RIGHT - LEFT, 1.2)
    v.room = room
  }

  const shake = (a) => {
    if (!reducedMotion) v.shake = Math.max(v.shake, a)
  }

  function bits(x, y, color, n, up = 60, speed = 220) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU
      const q = speed * (0.4 + Math.random() * 0.8)
      v.bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, life: 0.3 + Math.random() * 0.25, r: 1.4 + Math.random() * 2, color })
    }
  }

  const half = (s) => BOSSES[s.bossKey].body.w / 2

  function react(e, s) {
    if (e.type === 'hitBoss') {
      const from = Math.sign(e.x - e.from) || 1
      bits(e.x - from * (half(s) - 8), e.y, C.white, 9)
      shake(3)
    } else if (e.type === 'hurt') {
      bits(e.x, e.y, C.rose, 12)
      shake(7)
    } else if (e.type === 'cut') bits(e.x, e.y, C.hot, 6)
    else if (e.type === 'land' && e.hard) bits(e.x, FLOOR - 2, C.ash, 4, 30, 90)
    else if (e.type === 'bossStep') bits(e.x, FLOOR - 2, C.ash, 2, 24, 60)
    else if (e.type === 'impact' && e.attack === 'slam') {
      bits(e.x, FLOOR - 4, C.ash, 18, 150, 260)
      shake(8)
    } else if (e.type === 'pillarsUp') {
      for (const p of s.pillars) bits(p.x + p.w / 2, FLOOR - 4, C.ash, 4, 160, 140)
      shake(4)
    } else if (e.type === 'rainHit') {
      for (const x of e.xs ?? []) bits(x, FLOOR - 4, C.hot, 5, 110, 130)
      shake(3)
    } else if (e.type === 'roar') shake(9)
    else if (e.type === 'finalBlow') {
      bits(s.boss.x, FLOOR - 70, C.white, 22, 60, 320)
      shake(10)
    } else if (e.type === 'win') bits(s.boss.x, FLOOR - 40, v.mote, 26, 150, 170)
  }

  // ---------- Fighters ----------
  // One frame with its feet at (x, y), facing `face`. tint: { color, alpha } laid over it; glow: a coloured halo.
  function sprite({ img, sheet }, frame, x, y, face, { alpha = 1, tint = null, glow = 0, glowColor = C.rose } = {}) {
    const [sx, sy, w, h, left, top] = frame
    const k = sheet.scale
    let src = img
    let [cx, cy] = [sx, sy]
    if (tint && tint.alpha > 0) {
      if (scratch.width < w || scratch.height < h) {
        scratch.width = Math.max(scratch.width, w)
        scratch.height = Math.max(scratch.height, h)
      }
      sg.globalCompositeOperation = 'copy'
      sg.globalAlpha = 1
      sg.drawImage(img, sx, sy, w, h, 0, 0, w, h)
      sg.globalCompositeOperation = 'source-atop'
      sg.globalAlpha = tint.alpha
      sg.fillStyle = tint.color
      sg.fillRect(0, 0, w, h)
      src = scratch
      cx = cy = 0
    }
    g.save()
    g.globalAlpha *= alpha
    g.translate(x, y)
    if (face < 0) g.scale(-1, 1)
    if (glow > 0) {
      g.shadowColor = glowColor
      g.shadowBlur = glow * v.dpr * v.fit.scale
    }
    g.drawImage(src, cx, cy, w, h, left, top, w / k, h / k)
    g.restore()
  }

  function shadow(x, y, r) {
    const near = clamp(1 - (FLOOR - y) / 260, 0.25, 1)
    g.fillStyle = `rgba(0, 0, 0, ${0.5 * near})`
    g.beginPath()
    g.ellipse(x, FLOOR + 3, r * near, 5 * near, 0, 0, TAU)
    g.fill()
  }

  function boss(s, dt) {
    const b = s.boss
    const alpha = bossAlpha(s)
    if (alpha <= 0) return
    // Standing at the edge of its reach it starts and stops; the walk holds a beat so it doesn't flicker.
    v.walked = b.walking ? 0 : v.walked + dt
    const telling = b.mode === 'tell'
    const k = telling && b.tellDur ? clamp(1 - b.timer / b.tellDur, 0, 1) : 0
    const striking = b.mode === 'roar' || (b.mode === 'act' && b.attack !== 'pillars' && b.attack !== 'rain')
    g.globalAlpha = alpha
    shadow(b.x, b.y, half(s) + 20)
    if (b.mode === 'act' && b.attack === 'lunge') rush(b, half(s))
    if (v.art) {
      const flash = b.flash > 0 && !reducedMotion
      const tint = flash ? { color: C.white, alpha: 0.85 } : telling ? { color: C.rose, alpha: 0.16 + 0.3 * k } : striking ? { color: C.rose, alpha: 0.2 } : null
      sprite(v.art.foe, frameOf(v.art.foe.sheet, bossPose(s, { walking: v.walked < 0.12 })), b.x, b.y, b.face, { tint, glow: telling ? 6 + 16 * k : striking ? 16 : 0 })
    } else {
      g.fillStyle = telling || striking ? C.rose : C.paper
      g.fillRect(b.x - half(s), b.y - 150, half(s) * 2, 150)
    }
    g.globalAlpha = 1
    if (b.mode === 'roar') {
      g.strokeStyle = C.rose
      for (const lag of [0, 0.16]) {
        const age = b.modeT - lag
        if (age <= 0) continue
        g.globalAlpha = 0.6 * clamp(1 - age / 1.1, 0, 1)
        g.lineWidth = 3
        g.beginPath()
        g.arc(b.x, b.y - 90, 40 + age * 300, 0, TAU)
        g.stroke()
      }
      g.globalAlpha = 1
    }
  }

  // The charge pushes a wall of air ahead of it, as far and as tall as it can hit, and leaves streaks.
  function rush(b, half) {
    const d = b.data.dir ?? b.face
    g.save()
    g.lineCap = 'round'
    g.strokeStyle = C.rose
    g.lineWidth = 2
    for (let i = 0; i < 5; i++) {
      const y = FLOOR - 22 - i * 13
      g.globalAlpha = 0.5 - i * 0.05
      g.beginPath()
      g.moveTo(b.x - d * (half + 20 + ((i * 37) % 30)), y)
      g.lineTo(b.x - d * (half + 88 + ((i * 53) % 70)), y)
      g.stroke()
    }
    g.globalAlpha = 0.85
    g.fillStyle = C.rose
    g.beginPath()
    const [root, tip] = [b.x + d * (half + 52), d * 50]
    g.moveTo(root, FLOOR - 74)
    g.quadraticCurveTo(root + tip, FLOOR - 45, root, FLOOR - 16)
    g.quadraticCurveTo(root + tip * 0.64, FLOOR - 45, root, FLOOR - 74)
    g.fill()
    g.restore()
  }

  function player(s) {
    const p = s.player
    let alpha = 1
    if (s.over && !s.over.won) alpha = clamp(1.6 - s.ending / 0.7, 0, 1)
    shadow(p.x, p.y, 15)
    if (!v.art) {
      g.fillStyle = C.daylight
      g.globalAlpha = alpha
      g.fillRect(p.x - p.w / 2, p.y - p.h, p.w, p.h)
      g.globalAlpha = 1
      return crescent(p)
    }
    const { sheet } = v.art.you
    const ghost = { tint: { color: C.daylight, alpha: 0.9 } }
    for (let i = p.trail.length - 1; i >= 0; i -= 5) {
      const t = p.trail[i]
      sprite(v.art.you, frameOf(sheet, { clip: 'dash' }), t.x, t.y, p.face, { ...ghost, alpha: clamp(t.life * 2.4, 0, 0.42) })
    }
    // Just hit: it blinks, or under reduced motion shows faint.
    if (p.inv > 0 && p.inv < 5 && p.hp > 0) {
      if (reducedMotion) alpha *= 0.5
      else if (Math.floor(p.inv * 14) % 2 === 0) alpha *= 0.25
    }
    sprite(v.art.you, frameOf(sheet, playerPose(s)), p.x, p.y, p.face, { alpha, glow: 3, glowColor: 'rgba(157, 189, 255, 0.55)' })
    crescent(p)
  }

  // The slash: a crescent as wide as its reach, swept on in the first instants and gone by the end.
  function crescent(p) {
    const age = p.atkT
    if (age > 0.17) return
    const on = clamp(age / 0.06, 0.25, 1)
    g.save()
    g.translate(p.x, p.y - 26)
    if (p.atkDir === 'side') g.scale(p.face, 0.64) // as flat as its reach, so it clears the floor
    else {
      g.translate(0, p.atkDir === 'up' ? -8 : 6)
      g.scale(p.face, 1)
      g.rotate(p.atkDir === 'up' ? -Math.PI / 2 : Math.PI / 2)
    }
    g.globalAlpha = clamp((0.17 - age) / 0.09, 0, 1)
    const a0 = -1.15
    const a1 = a0 + 2.3 * on
    g.shadowColor = C.daylight
    g.shadowBlur = 12 * v.dpr * v.fit.scale
    g.fillStyle = '#F4F8FF'
    g.beginPath()
    g.arc(10, 0, 56, a0, a1)
    g.arc(-4, 0, 58, a1 * 0.86, a0 * 0.86, true)
    g.closePath()
    g.fill()
    g.restore()
  }

  // ---------- Dangers ----------
  // Warnings blink unless motion is reduced, then they hold steady.
  const blink = (speed) => (reducedMotion ? 0.7 : 0.45 + 0.4 * (Math.sin(v.t * speed) * 0.5 + 0.5))

  // Where something will land: a bright line on the floor under a column of light.
  function warning(x, w, height, speed) {
    const beam = g.createLinearGradient(0, FLOOR - height, 0, FLOOR)
    beam.addColorStop(0, 'rgba(157, 189, 255, 0.02)')
    beam.addColorStop(1, 'rgba(157, 189, 255, 0.34)')
    g.globalAlpha = blink(speed)
    g.fillStyle = beam
    g.fillRect(x, FLOOR - height, w, height)
    g.fillStyle = C.daylight
    g.fillRect(x, FLOOR - 3, w, 4)
    g.globalAlpha = 1
  }

  // Anything that hurts: rose with a pale heart and an ink edge, so it reads on every room.
  function danger(path, heart, fill = C.rose) {
    g.shadowColor = C.rose
    g.shadowBlur = 12 * v.dpr * v.fit.scale
    g.fillStyle = fill
    path()
    g.fill()
    g.shadowBlur = 0
    g.strokeStyle = C.ink
    g.lineWidth = 1.6
    g.stroke()
    if (heart) {
      g.fillStyle = C.hot
      heart()
      g.fill()
    }
  }

  const poly = (pts) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
  }

  function underfoot(s) {
    for (const m of s.marks) warning(m.x - m.w / 2, m.w, 60, 30)
    for (const pl of s.pillars) {
      if (pl.warn > 0) warning(pl.x, pl.w, 200, 28)
      else spike(pl)
    }
    for (const r of s.rain) if (r.warn > 0) warning(r.x - r.w / 2, r.w, FLOOR, 28)
    for (const w of s.waves) if (w.delay <= 0) wave(w)
    sweep(s.boss)
  }

  // Three blades of rock, the middle one as tall as the danger is.
  function spike(pl) {
    const mid = pl.x + pl.w / 2
    const rock = g.createLinearGradient(0, FLOOR - 200 * pl.up, 0, FLOOR)
    rock.addColorStop(0, '#FFA3B6')
    rock.addColorStop(0.35, C.rose)
    rock.addColorStop(1, '#6E1C34')
    for (const [dx, w, tall, lean] of [[-15, 22, 0.78, -5], [15, 22, 0.84, 5], [0, 30, 1, 0]]) {
      const h = 200 * pl.up * tall
      const x = mid + dx
      danger(
        () => poly([[x - w / 2, FLOOR], [x - w * 0.42 + lean * 0.7, FLOOR - h * 0.72], [x + lean, FLOOR - h], [x + w * 0.42 + lean * 0.7, FLOOR - h * 0.72], [x + w / 2, FLOOR]]),
        () => poly([[x - w * 0.02, FLOOR - h * 0.3], [x + lean * 0.7 - w * 0.12, FLOOR - h * 0.7], [x + lean, FLOOR - h * 0.95], [x + lean * 0.7 + w * 0.04, FLOOR - h * 0.7]]),
        rock,
      )
    }
  }

  // A crest running along the floor, curling the way it goes.
  function wave(w) {
    const d = w.dir
    const x = w.x
    const at = (dx, y) => [x + d * dx, FLOOR - y]
    danger(() => {
      g.beginPath()
      g.moveTo(...at(-24, 0))
      g.quadraticCurveTo(...at(-8, 8), ...at(-3, 34))
      g.quadraticCurveTo(...at(6, 30), ...at(12, 20))
      g.quadraticCurveTo(...at(4, 18), ...at(13, 0))
      g.closePath()
    }, () => {
      g.beginPath()
      g.moveTo(...at(-8, 0))
      g.quadraticCurveTo(...at(0, 8), ...at(0, 26))
      g.quadraticCurveTo(...at(3, 12), ...at(5, 0))
      g.closePath()
    })
  }

  // The greatsword's low arc, from behind it to as far as it reaches: whole while it cuts, then fading.
  function sweep(b) {
    if (b.attack !== 'sweep' || (b.mode !== 'act' && b.mode !== 'recover')) return
    const alpha = b.mode === 'act' ? 1 : 1 - b.modeT / 0.14
    if (alpha <= 0) return
    const cx = b.x + b.face * 70
    g.globalAlpha = alpha
    danger(() => {
      g.beginPath()
      g.ellipse(cx, FLOOR - 24, 134, 22, 0, 0, Math.PI)
      g.ellipse(cx - b.face * 12, FLOOR - 28, 118, 11, 0, Math.PI, 0, true)
      g.closePath()
    })
    g.globalAlpha = 1
  }

  function flying(s) {
    for (const r of s.rain) {
      if (r.warn > 0) continue
      const { x, y } = r
      const tail = g.createLinearGradient(0, y - 120, 0, y)
      tail.addColorStop(0, 'rgba(255, 107, 138, 0)')
      tail.addColorStop(1, 'rgba(255, 107, 138, 0.5)')
      g.fillStyle = tail
      g.fillRect(x - 7, y - 120, 14, 120)
      danger(() => poly([[x, y + 17], [x + 14, y - 8], [x + 5, y - 30], [x - 5, y - 30], [x - 14, y - 8]]), () => poly([[x, y + 9], [x + 5, y - 8], [x, y - 24], [x - 5, y - 8]]))
    }
    for (const o of s.shots) {
      const a = Math.atan2(o.vy, o.vx)
      g.save()
      g.translate(o.x, o.y)
      g.rotate(a)
      const tail = g.createLinearGradient(-46, 0, 0, 0)
      tail.addColorStop(0, 'rgba(255, 107, 138, 0)')
      tail.addColorStop(1, 'rgba(255, 107, 138, 0.7)')
      g.fillStyle = tail
      g.fillRect(-46, -4, 46, 8)
      danger(() => poly([[15, 0], [2, 8.5], [-12, 0], [2, -8.5]]), () => poly([[9, 0], [2, 4], [-6, 0], [2, -4]]))
      g.restore()
    }
  }

  // ---------- Air ----------
  function motes(dt) {
    g.fillStyle = v.mote
    for (const m of v.motes) {
      m.y -= m.s * dt
      if (m.y < -8) {
        m.y = FLOOR
        m.x = Math.random() * W
      }
      g.globalAlpha = 0.22 + 0.22 * Math.sin(v.t * 1.4 + m.p)
      g.beginPath()
      g.arc(m.x + Math.sin(v.t * 0.6 + m.p) * 14, m.y, m.r, 0, TAU)
      g.fill()
    }
    g.globalAlpha = 1
  }

  function drawBits(dt) {
    for (const q of v.bits) {
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.vy += 700 * dt
      q.life -= dt
      g.globalAlpha = clamp(q.life * 4, 0, 1)
      g.fillStyle = q.color
      g.beginPath()
      g.arc(q.x, Math.min(q.y, FLOOR), q.r, 0, TAU)
      g.fill()
    }
    g.globalAlpha = 1
    v.bits = v.bits.filter((q) => q.life > 0)
  }

  // ---------- Text ----------
  function hud(s, name, showControls) {
    const b = s.boss
    const p = s.player
    g.save()
    g.textBaseline = 'alphabetic'
    g.shadowColor = 'rgba(0, 0, 0, 0.8)'
    const blur = (8 * v.dpr * v.fit.scale * W) / HUD.w
    g.shadowBlur = blur
    if (s.intro > 0) {
      // The name card while the fight gets ready.
      g.globalAlpha = clamp(Math.sin((1 - s.intro / INTRO) * Math.PI) * 2, 0, 1)
      g.fillStyle = C.paper
      g.textAlign = 'center'
      g.font = `600 40px ${FONT}`
      g.fillText(name, HUD.w / 2, HUD.h / 2 - 70)
      g.restore()
      return
    }
    g.font = `500 13px ${FONT}`
    g.fillStyle = C.paper
    g.textAlign = 'left'
    g.fillText(name, 160, 38)
    g.fillStyle = 'rgba(7, 8, 12, 0.62)'
    g.beginPath()
    g.roundRect(160, 47, HUD.w - 320, 5, 2.5)
    g.fill()
    const full = (HUD.w - 320) * Math.max(0, b.hp / b.maxHp)
    g.shadowBlur = 0
    if (full > 0) {
      g.fillStyle = C.paper
      g.beginPath()
      g.roundRect(160, 47, full, 5, 2.5)
      g.fill()
    }
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.arc(46 + i * 18, 44, 5.5, 0, TAU)
      g.fillStyle = i < p.hp ? C.daylight : 'rgba(7, 8, 12, 0.62)'
      g.fill()
      g.strokeStyle = i < p.hp ? C.ink : 'rgba(255, 255, 255, 0.35)'
      g.lineWidth = 1.2
      g.stroke()
    }
    const left = Math.max(0, Math.ceil(s.limit - s.t))
    g.shadowBlur = blur
    g.textAlign = 'right'
    g.fillStyle = s.limit - s.t < 20 ? C.rose : C.paper
    g.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, HUD.w - 40, 48)
    if (showControls && s.t < 3.5 && !s.over) {
      g.globalAlpha = s.t < 3 ? 1 : (3.5 - s.t) * 2
      g.textAlign = 'center'
      g.fillStyle = C.paper
      g.fillText(HINT, HUD.w / 2, HUD.h - 22)
    }
    g.restore()
  }

  function draw(s, events, dt, { name = '', showControls = false } = {}) {
    v.t += dt
    for (const e of events) react(e, s)
    v.shake *= Math.pow(0.002, dt)
    if (v.shake < 0.2) v.shake = 0
    const k = v.dpr * v.fit.scale
    const ox = v.dpr * v.fit.x
    const oy = v.dpr * v.fit.y
    const sx = v.shake ? (Math.random() * 2 - 1) * v.shake * k : 0
    const sy = v.shake ? (Math.random() * 2 - 1) * v.shake * 0.7 * k : 0

    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.fillStyle = C.ink
    g.fillRect(0, 0, canvas.width, canvas.height)
    if (v.room) g.drawImage(v.room, sx, sy)

    g.setTransform(k, 0, 0, k, ox + sx, oy + sy)
    motes(dt)
    underfoot(s)
    boss(s, dt)
    player(s)
    flying(s)
    drawBits(dt)

    const t = (k * W) / HUD.w
    g.setTransform(t, 0, 0, t, ox, oy)
    hud(s, name, showControls)
  }

  return { sizeTo, use, draw }
}
