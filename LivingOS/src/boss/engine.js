// The boss fight: one arena, one boss, about a minute or two.
//
// Every boss attack runs tell -> attack -> recovery. The tell is always visible
// (the boss turns Rose, crouches, leans or marks the floor) and every attack has a
// counter: jump it, dash through it (dashing makes you briefly untouchable), or stand
// in the gap. Recovery is when the boss is open. At half health it roars and gains
// new attacks instead of just more health.
//
// Pure logic plus a canvas renderer. No DOM, so it can be stepped in tests.

export const W = 960
export const H = 540
const FLOOR = 470
const LEFT = 32
const RIGHT = 928
const GRAVITY = 2200
const TIME_LIMIT = 150

const C = {
  ink: '#0B0B0C',
  graphite: '#151518',
  line: '#26262B',
  paper: '#EDEDED',
  ash: '#8A8A93',
  daylight: '#9DBDFF',
  rose: '#FF6B8A',
}

const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

function circleRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w)
  const ny = clamp(cy, rect.y, rect.y + rect.h)
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r
}

/**
 * difficulty: 1 = standard first pass; grows with pass length, passes today and the level setting.
 * sound: optional { tell, slash, hit, hurt, land, roar, win } functions.
 */
export function createGame({ difficulty = 1, reducedMotion = false, sound = {} } = {}) {
  const d = clamp(difficulty, 0.8, 2.2)
  const pace = 0.85 + 0.25 * d // how fast the boss moves and recovers
  const tellScale = 1 / (0.7 + 0.3 * d) // longer tells on easier fights
  const maxHp = Math.round(24 * (0.8 + 0.3 * d))
  const play = (name) => sound[name]?.()

  const s = {
    t: 0,
    over: null, // { won, reason, time, hitsTaken }
    ending: 0,
    shake: 0,
    hitstop: 0,
    player: {
      x: 220, y: FLOOR, vx: 0, vy: 0, w: 18, h: 30, face: 1,
      ground: true, coyote: 0, buffer: 0, airDash: true,
      hp: 3, inv: 0, dash: 0, dashCd: 0, knock: 0,
      atk: 0, atkCd: 0, atkDir: 'side', atkHit: false,
      hitsTaken: 0, trail: [],
    },
    boss: {
      x: 720, y: FLOOR, w: 62, h: 92, vx: 0, vy: 0, face: -1,
      hp: maxHp, maxHp, phase: 1,
      mode: 'idle', timer: 1.4, attack: null, data: {}, flash: 0, history: [],
    },
    shots: [], // orbs: { x, y, vx, vy, r }
    waves: [], // ground waves: { x, dir, speed, w, h, delay }
    pillars: [], // { x, w, warn, up, life }
    marks: [], // floor markers: { x, w, life }
    particles: [],
  }

  // ---------- Boss attacks ----------
  const attacks = {
    charge: {
      tell: 0.62,
      recover: 0.75,
      start(b, p) {
        b.data = { dir: p.x < b.x ? -1 : 1, legs: s.boss.phase === 2 ? 2 : 1 }
        b.face = b.data.dir
      },
      update(b, dt) {
        const speed = 820 * Math.min(pace, 1.45)
        b.vx = b.data.dir * speed
        b.x += b.vx * dt
        const lo = LEFT + b.w / 2
        const hi = RIGHT - b.w / 2
        if (b.x <= lo || b.x >= hi) {
          b.x = clamp(b.x, lo, hi)
          b.vx = 0
          shake(0.18)
          play('land')
          burst(b.x + b.data.dir * b.w / 2, FLOOR - 30, C.paper, 8)
          b.data.legs -= 1
          if (b.data.legs > 0) {
            // Phase 2: turn and go again after a short second tell.
            b.data.dir *= -1
            b.face = b.data.dir
            b.mode = 'tell'
            b.timer = 0.38 * tellScale
            play('tell')
            return false
          }
          return true
        }
        return false
      },
    },

    slam: {
      tell: 0.5,
      recover: 0.62,
      start(b, p) {
        const target = clamp(p.x, LEFT + b.w / 2, RIGHT - b.w / 2)
        const air = 0.78 / Math.min(pace, 1.35)
        b.data = { target, air, t: 0, x0: b.x, landed: false }
        b.vx = (target - b.x) / air
        b.vy = (-GRAVITY * air) / 2
        s.marks.push({ x: target - 40, w: 80, life: air })
      },
      update(b, dt) {
        b.data.t += dt
        b.x += b.vx * dt
        b.vy += GRAVITY * dt
        b.y += b.vy * dt
        if (b.y >= FLOOR && b.vy > 0) {
          b.y = FLOOR
          b.vx = 0
          b.vy = 0
          shake(0.3)
          play('land')
          burst(b.x, FLOOR, C.paper, 10)
          const speed = 430 * Math.min(pace, 1.5)
          for (const dir of [-1, 1]) {
            s.waves.push({ x: b.x + dir * (b.w / 2), dir, speed, w: 18, h: 24, delay: 0 })
            if (b.phase === 2) s.waves.push({ x: b.x + dir * (b.w / 2), dir, speed, w: 18, h: 24, delay: 0.42 })
          }
          return true
        }
        return false
      },
    },

    orbs: {
      tell: 0.52,
      recover: 0.55,
      start(b, p) {
        const count = b.phase === 2 ? 5 : 3
        const ox = b.x
        const oy = b.y - b.h + 10
        const base = Math.atan2(p.y - 16 - oy, p.x - ox)
        const spread = 0.2
        const speed = 330 * Math.min(pace, 1.5)
        for (let i = 0; i < count; i++) {
          const a = base + (i - (count - 1) / 2) * spread
          s.shots.push({ x: ox, y: oy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 9 })
        }
        play('slash')
      },
      update() {
        return true
      },
    },

    pillars: {
      tell: 0.25,
      recover: 0.5,
      phase: 2,
      start(b, p) {
        // Pillars every 150 px, lined up so one lands on you. The gaps between are safe.
        const step = 150
        const w = 54
        let x = p.x - Math.floor((p.x - LEFT) / step) * step
        const warn = 0.85 * tellScale
        for (; x < RIGHT; x += step) {
          if (x - w / 2 > LEFT && x + w / 2 < RIGHT) s.pillars.push({ x: x - w / 2, w, warn, up: 0, life: 0.45 })
        }
        b.data = { wait: warn + 0.5 }
      },
      update(b, dt) {
        b.data.wait -= dt
        return b.data.wait <= 0
      },
    },
  }

  function chooseAttack() {
    const b = s.boss
    const p = s.player
    const dist = Math.abs(p.x - b.x)
    const pool = b.phase === 1 ? ['charge', 'slam', 'orbs'] : ['charge', 'slam', 'orbs', 'pillars', 'pillars']
    const weights = pool.map((name) => {
      let w = 1
      if (name === 'slam' && dist < 260) w += 0.8
      if ((name === 'charge' || name === 'orbs') && dist > 300) w += 0.6
      if (b.history[0] === name) w *= 0.25
      if (b.history[0] === name && b.history[1] === name) w = 0
      return w
    })
    let r = Math.random() * weights.reduce((a, x) => a + x, 0)
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]
      if (r <= 0) return pool[i]
    }
    return pool[0]
  }

  // ---------- Effects ----------
  function shake(v) {
    if (!reducedMotion) s.shake = Math.max(s.shake, v)
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      s.particles.push({ x, y, vx: rand(-260, 260), vy: rand(-380, -60), life: rand(0.25, 0.5), color, size: rand(2, 4) })
    }
  }

  // ---------- Rects ----------
  const playerRect = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h })
  const bossRect = (b) => {
    const crouch = b.mode === 'tell' && b.attack === 'slam' ? 0.18 : 0
    const h = b.h * (1 - crouch)
    return { x: b.x - b.w / 2 + 6, y: b.y - h + 4, w: b.w - 12, h: h - 4 }
  }

  function slashRect(p) {
    if (p.atkDir === 'up') return { x: p.x - 28, y: p.y - p.h - 58, w: 56, h: 58 }
    if (p.atkDir === 'down') return { x: p.x - 26, y: p.y - 6, w: 52, h: 58 }
    return p.face > 0 ? { x: p.x + 4, y: p.y - p.h - 8, w: 60, h: p.h + 14 } : { x: p.x - 64, y: p.y - p.h - 8, w: 60, h: p.h + 14 }
  }

  // ---------- Damage ----------
  function hurtPlayer(fromX) {
    const p = s.player
    if (p.inv > 0 || p.dash > 0 || s.over) return
    p.hp -= 1
    p.hitsTaken += 1
    p.inv = 1.1
    p.vy = -430
    p.knock = (p.x < fromX ? -1 : 1) * 420
    shake(0.35)
    s.hitstop = 0.09
    play('hurt')
    burst(p.x, p.y - 15, C.paper, 12)
    if (p.hp <= 0) end(false, 'dead')
  }

  function hurtBoss() {
    const b = s.boss
    if (b.mode === 'roar' || b.hp <= 0) return false
    b.hp -= 1
    b.flash = 0.08
    s.hitstop = 0.035
    play('hit')
    if (b.hp <= 0) {
      b.mode = 'dying'
      b.timer = 0.9
      s.shots = []
      s.waves = []
      s.pillars = []
      s.marks = []
      shake(0.4)
      play('win')
      return true
    }
    if (b.phase === 1 && b.hp <= b.maxHp / 2) {
      b.phase = 2
      b.mode = 'roar'
      b.timer = 1.1
      b.vx = 0
      s.shots = []
      shake(0.5)
      play('roar')
    }
    return true
  }

  function end(won, reason) {
    if (s.over) return
    s.over = { won, reason, time: s.t, hitsTaken: s.player.hitsTaken }
  }

  // ---------- Step ----------
  function step(dt, input) {
    if (s.over) {
      s.ending += dt
      updateParticles(dt)
      return
    }
    if (s.hitstop > 0) {
      s.hitstop -= dt
      return
    }
    s.t += dt
    s.shake = Math.max(0, s.shake - dt)
    if (s.t >= TIME_LIMIT) end(false, 'time')

    updatePlayer(dt, input)
    updateBoss(dt)
    updateHazards(dt)
    updateParticles(dt)
  }

  function updatePlayer(dt, input) {
    const p = s.player
    p.inv = Math.max(0, p.inv - dt)
    p.dashCd -= dt
    p.atkCd -= dt
    p.atk -= dt
    p.buffer = input.jumpPressed ? 0.12 : p.buffer - dt
    p.knock *= Math.pow(0.0008, dt)

    if (input.dashPressed && p.dashCd <= 0 && p.dash <= 0 && (p.ground || p.airDash)) {
      p.dash = 0.17
      p.dashCd = 0.48
      if (!p.ground) p.airDash = false
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      if (dir) p.face = dir
    }

    if (p.dash > 0) {
      p.dash -= dt
      p.vx = p.face * 760
      p.vy = 0
      p.trail.push({ x: p.x, y: p.y, life: 0.18 })
    } else {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      if (dir && p.atk <= 0) p.face = dir
      p.vx = dir * 290 + p.knock
      p.vy += GRAVITY * dt
      if (!input.jumpHeld && p.vy < 0) p.vy += 2800 * dt // short hop when you let go early
      p.vy = Math.min(p.vy, 1100)
    }

    if (p.buffer > 0 && (p.ground || p.coyote > 0) && p.dash <= 0) {
      p.vy = -770
      p.ground = false
      p.coyote = 0
      p.buffer = 0
    }

    if (input.attackPressed && p.atkCd <= 0) {
      p.atk = 0.12
      p.atkCd = 0.3
      p.atkHit = false
      p.atkDir = input.up ? 'up' : input.down && !p.ground ? 'down' : 'side'
      play('slash')
    }

    p.x = clamp(p.x + p.vx * dt, LEFT + p.w / 2, RIGHT - p.w / 2)
    p.y += p.vy * dt
    if (p.y >= FLOOR) {
      p.y = FLOOR
      p.vy = 0
      p.ground = true
      p.airDash = true
      p.coyote = 0.09
    } else {
      p.ground = false
      p.coyote -= dt
    }

    for (const t of p.trail) t.life -= dt
    p.trail = p.trail.filter((t) => t.life > 0)

    // The slash: hits the boss once per swing, and cuts orbs out of the air.
    if (p.atk > 0) {
      const hit = slashRect(p)
      if (!p.atkHit && s.boss.mode !== 'dying' && overlap(hit, bossRect(s.boss))) {
        if (hurtBoss()) {
          p.atkHit = true
          burst(hit.x + hit.w / 2, hit.y + hit.h / 2, C.daylight, 6)
          if (p.atkDir === 'down') {
            p.vy = -640 // bounce off the boss
            p.airDash = true
          } else if (p.atkDir === 'side') {
            p.knock = -p.face * 240
          }
        }
      }
      for (const o of s.shots) {
        if (circleRect(o.x, o.y, o.r, hit)) {
          o.dead = true
          burst(o.x, o.y, C.rose, 5)
          if (p.atkDir === 'down') p.vy = -560
        }
      }
    }
  }

  function updateBoss(dt) {
    const b = s.boss
    const p = s.player
    b.flash = Math.max(0, b.flash - dt)

    if (b.mode === 'dying') {
      b.timer -= dt
      if (Math.random() < 0.5) burst(b.x + rand(-30, 30), b.y - rand(10, 90), C.paper, 1)
      if (b.timer <= 0) end(true, 'win')
      return
    }

    if (b.mode === 'roar') {
      b.timer -= dt
      if (b.timer <= 0) {
        b.mode = 'idle'
        b.timer = 0.4
      }
      return
    }

    if (b.mode === 'idle') {
      b.face = p.x < b.x ? -1 : 1
      const dist = Math.abs(p.x - b.x)
      const walk = dist > 240 ? 1 : dist < 120 ? -0.6 : 0
      b.x = clamp(b.x + b.face * walk * 95 * pace * dt, LEFT + b.w / 2, RIGHT - b.w / 2)
      b.timer -= dt
      if (b.timer <= 0) {
        b.attack = chooseAttack()
        b.history.unshift(b.attack)
        b.history.length = 2
        b.mode = 'tell'
        b.timer = attacks[b.attack].tell * tellScale
        attacks[b.attack].start(b, p)
        play('tell')
      }
    } else if (b.mode === 'tell') {
      b.timer -= dt
      if (b.timer <= 0) b.mode = 'act'
    } else if (b.mode === 'act') {
      if (attacks[b.attack].update(b, dt)) {
        b.mode = 'recover'
        b.timer = attacks[b.attack].recover / pace
      }
    } else if (b.mode === 'recover') {
      b.timer -= dt
      if (b.timer <= 0) {
        b.mode = 'idle'
        b.timer = rand(0.35, 0.75) / pace
      }
    }

    // Touching the boss hurts, as it should.
    if (b.mode !== 'dying' && overlap(playerRect(p), bossRect(b))) hurtPlayer(b.x)
  }

  function updateHazards(dt) {
    const p = s.player
    const pr = playerRect(p)

    for (const o of s.shots) {
      o.x += o.vx * dt
      o.y += o.vy * dt
      if (o.y + o.r >= FLOOR) o.dead = true
      if (o.x < LEFT || o.x > RIGHT || o.y < -40) o.dead = true
      if (!o.dead && circleRect(o.x, o.y, o.r - 2, pr)) {
        o.dead = true
        hurtPlayer(o.x)
      }
    }
    s.shots = s.shots.filter((o) => !o.dead)

    for (const w of s.waves) {
      if (w.delay > 0) {
        w.delay -= dt
        continue
      }
      w.x += w.dir * w.speed * dt
      if (w.x < LEFT || w.x > RIGHT) w.dead = true
      const rect = { x: w.x - w.w / 2, y: FLOOR - w.h, w: w.w, h: w.h }
      if (!w.dead && overlap(pr, rect)) hurtPlayer(w.x)
    }
    s.waves = s.waves.filter((w) => !w.dead)

    for (const pl of s.pillars) {
      if (pl.warn > 0) {
        pl.warn -= dt
        if (pl.warn <= 0) {
          shake(0.15)
          play('land')
        }
        continue
      }
      pl.up = Math.min(1, pl.up + dt / 0.07)
      pl.life -= dt
      const height = 200 * pl.up
      if (overlap(pr, { x: pl.x + 4, y: FLOOR - height, w: pl.w - 8, h: height })) hurtPlayer(pl.x + pl.w / 2)
      if (pl.life <= 0) pl.dead = true
    }
    s.pillars = s.pillars.filter((pl) => !pl.dead)

    for (const m of s.marks) m.life -= dt
    s.marks = s.marks.filter((m) => m.life > 0)
  }

  function updateParticles(dt) {
    for (const q of s.particles) {
      q.life -= dt
      q.vy += 1400 * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
    }
    s.particles = s.particles.filter((q) => q.life > 0)
  }

  // ---------- Render ----------
  function render(ctx, { name = '', showControls = true } = {}) {
    ctx.fillStyle = C.ink
    ctx.fillRect(0, 0, W, H)

    ctx.save()
    if (s.shake > 0) ctx.translate(rand(-1, 1) * s.shake * 14, rand(-1, 1) * s.shake * 10)

    // Arena: the floor and two faint walls.
    ctx.fillStyle = C.line
    ctx.fillRect(LEFT, FLOOR, RIGHT - LEFT, 2)
    ctx.fillRect(LEFT - 2, FLOOR - 260, 2, 262)
    ctx.fillRect(RIGHT, FLOOR - 260, 2, 262)

    // Floor markers (where the boss will land).
    for (const m of s.marks) {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(s.t * 30)
      ctx.fillStyle = C.rose
      ctx.fillRect(m.x, FLOOR - 3, m.w, 3)
    }
    ctx.globalAlpha = 1

    // Pillars: a pulsing warning strip, then the pillar.
    for (const pl of s.pillars) {
      if (pl.warn > 0) {
        ctx.globalAlpha = 0.25 + 0.5 * (Math.sin(s.t * 28) * 0.5 + 0.5)
        ctx.fillStyle = C.rose
        ctx.fillRect(pl.x, FLOOR - 4, pl.w, 4)
        ctx.globalAlpha = 0.08
        ctx.fillRect(pl.x, FLOOR - 200, pl.w, 200)
        ctx.globalAlpha = 1
      } else {
        const height = 200 * pl.up
        ctx.fillStyle = C.rose
        roundRect(ctx, pl.x, FLOOR - height, pl.w, height, 4)
      }
    }

    // Ground waves.
    for (const w of s.waves) {
      if (w.delay > 0) continue
      ctx.fillStyle = C.rose
      roundRect(ctx, w.x - w.w / 2, FLOOR - w.h, w.w, w.h, 4)
    }

    drawBoss(ctx)
    drawPlayer(ctx)

    // Orbs.
    for (const o of s.shots) {
      ctx.fillStyle = C.rose
      ctx.beginPath()
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 2
      ctx.stroke()
    }

    for (const q of s.particles) {
      ctx.globalAlpha = Math.max(0, q.life * 2)
      ctx.fillStyle = q.color
      ctx.fillRect(q.x, q.y, q.size, q.size)
    }
    ctx.globalAlpha = 1
    ctx.restore()

    drawHud(ctx, name, showControls)
  }

  function drawBoss(ctx) {
    const b = s.boss
    if (b.mode === 'dying' && b.timer < 0.3) return
    const telling = b.mode === 'tell' || (b.mode === 'act' && b.attack !== 'pillars')
    const crouch = b.mode === 'tell' && b.attack === 'slam' ? 0.18 : 0
    const lean = b.mode === 'tell' && b.attack === 'charge' ? -b.face * 10 : 0
    const h = b.h * (1 - crouch)
    const x = b.x - b.w / 2
    const y = b.y - h

    ctx.save()
    ctx.translate(lean, 0)
    ctx.fillStyle = b.flash > 0 ? C.paper : C.graphite
    roundRect(ctx, x, y, b.w, h, 10)
    ctx.lineWidth = 2
    ctx.strokeStyle = telling || b.mode === 'roar' ? C.rose : C.paper
    strokeRoundRect(ctx, x, y, b.w, h, 10)

    // The visor: a slit that faces you and glows Rose during a tell.
    const vy = y + 22
    const vw = b.w * 0.5
    const vx = b.face > 0 ? b.x - vw / 2 + 8 : b.x - vw / 2 - 8
    ctx.fillStyle = telling || b.mode === 'roar' ? C.rose : C.ash
    ctx.fillRect(vx, vy, vw, 4)

    // Orb tell: the charge gathering on its crown.
    if (b.mode === 'tell' && b.attack === 'orbs') {
      const k = 1 - b.timer / (attacks.orbs.tell * tellScale)
      ctx.fillStyle = C.rose
      ctx.beginPath()
      ctx.arc(b.x, y - 4, 3 + 7 * clamp(k, 0, 1), 0, Math.PI * 2)
      ctx.fill()
    }
    // Recovery: the boss sags; this is your opening.
    if (b.mode === 'recover') {
      ctx.fillStyle = C.ink
      ctx.fillRect(x + 8, y + h - 10, b.w - 16, 2)
    }
    ctx.restore()

    if (b.mode === 'roar') {
      ctx.strokeStyle = C.rose
      ctx.globalAlpha = 0.5 * (b.timer / 1.1)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(b.x, b.y - h / 2, 60 + (1.1 - b.timer) * 260, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  function drawPlayer(ctx) {
    const p = s.player
    for (const t of p.trail) {
      ctx.globalAlpha = t.life * 2.2
      ctx.fillStyle = C.daylight
      ctx.fillRect(t.x - p.w / 2, t.y - p.h, p.w, p.h)
    }
    ctx.globalAlpha = 1
    if (p.inv > 0 && Math.floor(p.inv * 14) % 2 === 0) return
    if (s.over && !s.over.won) return

    ctx.fillStyle = C.paper
    roundRect(ctx, p.x - p.w / 2, p.y - p.h, p.w, p.h, 4)
    ctx.fillStyle = C.ink
    ctx.fillRect(p.face > 0 ? p.x + 1 : p.x - 8, p.y - p.h + 7, 7, 3)

    if (p.atk > 0) {
      const k = 1 - p.atk / 0.12
      ctx.strokeStyle = C.daylight
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      const cx = p.x
      const cy = p.y - p.h / 2
      if (p.atkDir === 'side') {
        const a0 = p.face > 0 ? -1.1 : Math.PI + 1.1
        const a1 = p.face > 0 ? 1.1 : Math.PI - 1.1
        ctx.arc(cx + p.face * 8, cy, 44, a0, a0 + (a1 - a0) * Math.min(1, k + 0.4), p.face < 0)
      } else if (p.atkDir === 'up') {
        ctx.arc(cx, cy - 10, 44, Math.PI + 0.5, Math.PI + 0.5 + (Math.PI - 1) * Math.min(1, k + 0.4))
      } else {
        ctx.arc(cx, cy + 10, 44, 0.5, 0.5 + (Math.PI - 1) * Math.min(1, k + 0.4))
      }
      ctx.stroke()
    }
  }

  function drawHud(ctx, name, showControls) {
    const b = s.boss
    const p = s.player

    // Boss: name, phase, a thin health bar across the top.
    ctx.font = '500 13px "Geist Variable", system-ui, sans-serif'
    ctx.fillStyle = C.paper
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(name, 160, 40)
    ctx.textAlign = 'right'
    ctx.fillStyle = C.ash
    ctx.font = '500 12px "Geist Mono Variable", ui-monospace, monospace'
    ctx.fillText(b.phase === 1 ? 'PHASE I' : 'PHASE II', W - 160, 40)
    ctx.fillStyle = C.line
    ctx.fillRect(160, 50, W - 320, 3)
    ctx.fillStyle = b.phase === 2 ? C.rose : C.paper
    ctx.fillRect(160, 50, (W - 320) * Math.max(0, b.hp / b.maxHp), 3)

    // You: three pips.
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(46 + i * 18, 44, 5, 0, Math.PI * 2)
      if (i < p.hp) {
        ctx.fillStyle = C.daylight
        ctx.fill()
      } else {
        ctx.strokeStyle = C.line
        ctx.lineWidth = 1.5
        ctx.stroke()
      }
    }

    // Time left.
    ctx.textAlign = 'right'
    ctx.fillStyle = TIME_LIMIT - s.t < 20 ? C.rose : C.ash
    const left = Math.max(0, Math.ceil(TIME_LIMIT - s.t))
    ctx.fillText(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, W - 40, 48)

    if (showControls && s.t < 3.5) {
      ctx.globalAlpha = s.t < 3 ? 1 : (3.5 - s.t) * 2
      ctx.textAlign = 'center'
      ctx.fillStyle = C.ash
      ctx.font = '500 12px "Geist Mono Variable", ui-monospace, monospace'
      ctx.fillText('A D  move    SPACE  jump    J  attack    SHIFT  dash    W / S  aim up / down', W / 2, H - 24)
      ctx.globalAlpha = 1
    }
  }

  return { step, render, state: s }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
  ctx.fill()
}

function strokeRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
  ctx.stroke()
}

// How hard today's boss is. Longer passes, later passes and the level setting all add up.
export function difficultyFor({ minutes, passNo, level }) {
  const lengthBonus = { 5: 0, 10: 0.06, 15: 0.12, 20: 0.16, 30: 0.24, 45: 0.32, 60: 0.4 }[minutes] ?? minutes / 150
  const levelBase = { standard: 1, hard: 1.25, brutal: 1.5 }[level] ?? 1
  return levelBase + lengthBonus + 0.07 * Math.max(0, passNo - 1)
}
