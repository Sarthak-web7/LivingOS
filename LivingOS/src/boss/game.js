// The boss fight's rules: one arena, the Wanderer against the Warden, about a minute or two.
//
// Every attack runs tell -> act -> recover. The tell is a pose and a sound you can learn,
// and it always lasts at least MIN_TELL. Every attack has an answer: jump it, dash through
// it (a dash makes you untouchable), cut it, or stand in a gap. Recovery is the opening.
// The Warden changes at 65% and 30% health: it roars (pushing you back, no damage) and
// gains attacks. In Phase III it chains two attacks with no pause, then recovers.
//
// Pure logic, no DOM: it runs in Node for the tests and the bot simulation. It reports what
// happened as events; the renderer and the sound turn them into pixels and noise.

export const W = 960
export const H = 540
export const FLOOR = 470
export const LEFT = 52
export const RIGHT = 908
export const TIME_LIMIT = 150
export const INTRO = 1.6

const GRAVITY = 2200
const MIN_TELL = 0.35
const BOSS_H = 150
const ROAR = 1.1
const HP_BASE = 40 // slashes to win at difficulty 1 (spec said about 30; raised in tuning so fights last 60-110 s)
const CROWD = 130 // within this, the boss's idle gap runs 6x faster
const DYING = 1.4

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

function circleRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w)
  const ny = clamp(cy, rect.y, rect.y + rect.h)
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r
}

// How low the Warden crouches in each pose, 0 standing to 1 deep. Its box shrinks with it.
const CROUCH = {
  tell: { lunge: 0.5, slam: 0.8, volley: 0.15, sweep: 0.5, pillars: 0.78, rain: 0.1 },
  act: { lunge: 0.28, slam: 0.35, volley: 0.15, sweep: 0.55, pillars: 0.78, rain: 0.1 },
}

/**
 * difficulty: 1 = standard first pass; difficultyFor() sets it.
 * rng: a () => [0, 1) source, so tests and the simulation can repeat a fight.
 */
export function createGame({ difficulty = 1, rng = Math.random } = {}) {
  const d = clamp(difficulty, 0.8, 2.2)
  const pace = 1.05 + 0.25 * d // how fast the Warden moves and recovers
  const tellScale = 1 / (0.7 + 0.3 * d) // longer tells on easier fights
  const maxHp = Math.round(HP_BASE * (0.8 + 0.2 * d))
  const rand = (a, b) => a + rng() * (b - a)
  const tellFor = (base) => Math.max(MIN_TELL, base * tellScale)

  const s = {
    t: 0, // the fight clock: starts when the intro card is gone
    time: 0, // everything, intro and hitstop included
    intro: INTRO,
    over: null, // { won, reason, time, hitsTaken }
    ending: 0,
    hitstop: 0,
    slowmo: 0,
    player: {
      x: 240, y: FLOOR, vx: 0, vy: 0, w: 20, h: 44, face: 1,
      ground: true, coyote: 0, buffer: 0, airDash: true,
      hp: 3, inv: 0, dash: 0, dashCd: 0, knock: 0,
      atk: 0, atkCd: 0, atkT: 9, atkDir: 'side', atkHit: false,
      hitsTaken: 0, landT: 9, runT: 0, trail: [],
    },
    boss: {
      x: 700, y: FLOOR, vx: 0, vy: 0, face: -1,
      hp: maxHp, maxHp, phase: 1, artPhase: 1,
      mode: 'intro', attack: null, timer: 0, tellDur: 0, modeT: 0, prevMode: null,
      flash: 0, walking: false, walked: 0, history: [], chained: false, data: {},
    },
    shots: [], // talismans: { x, y, vx, vy, r, spin }
    waves: [], // ground waves: { x, dir, speed, delay }
    pillars: [], // seal pillars: { x, w, warn, warnDur, up, life, lifeMax }
    marks: [], // landing markers: { x, w, life }
    rain: [], // falling seals: { x, w, warn, warnDur, fall, y, landed }
    events: [],
  }

  function emit(type, o = {}) {
    s.events.push({ type, ...o })
    if (s.events.length > 300) s.events.splice(0, s.events.length - 300)
  }

  function setMode(b, mode, timer = 0) {
    b.prevMode = b.mode
    b.mode = mode
    b.timer = timer
    b.modeT = 0
  }

  // ---------- The Warden's attacks ----------
  const ATTACKS = {
    // Pulls back low, then drives forward with the glaive leading. In Phase II+ it turns and comes back.
    lunge: {
      phases: 1,
      tell: 0.62,
      recover: 0.5,
      start(b, p) {
        b.face = p.x < b.x ? -1 : 1
        b.data = { dir: b.face, dist: 0, legs: b.phase >= 2 ? 2 : 1 }
      },
      update(b, dt) {
        const speed = 900 * Math.min(pace, 1.4)
        const step = b.data.dir * speed * dt
        const lo = LEFT + 40
        const hi = RIGHT - 40
        b.x = clamp(b.x + step, lo, hi)
        b.data.dist += Math.abs(step)
        if (b.data.dist < 420 && b.x > lo && b.x < hi) return false
        emit('impact', { attack: 'lunge', x: b.x })
        b.data.legs -= 1
        if (b.data.legs > 0) {
          // The return lunge: a short second tell, then back the other way.
          b.data.dir *= -1
          b.data.dist = 0
          b.face = b.data.dir
          const t = tellFor(0.38)
          setMode(b, 'tell', t)
          b.tellDur = t
          emit('tell', { attack: 'lunge', x: b.x, again: true })
          return false
        }
        return true
      },
      zones(b) {
        // The glaive leads, low: a band in front of the body.
        const front = b.x + b.data.dir * 32
        return [{ x: b.data.dir > 0 ? front : front - 80, y: FLOOR - 70, w: 80, h: 50 }]
      },
    },

    // Crouches and marks where it will land, leaps, crashes down and sends a wave each way.
    slam: {
      phases: 1,
      tell: 0.5,
      recover: 0.42,
      start(b, p) {
        b.face = p.x < b.x ? -1 : 1
        const target = clamp(p.x, LEFT + 40, RIGHT - 40)
        const air = 0.78 / Math.min(pace, 1.35)
        b.data = { target, air, launched: false }
        s.marks.push({ x: target, w: 110, life: b.tellDur + air })
      },
      update(b, dt) {
        if (!b.data.launched) {
          b.data.launched = true
          b.vx = (b.data.target - b.x) / b.data.air
          b.vy = (-GRAVITY * b.data.air) / 2
        }
        b.x += b.vx * dt
        b.vy += GRAVITY * dt
        b.y += b.vy * dt
        if (b.y < FLOOR || b.vy <= 0) return false
        b.y = FLOOR
        b.vx = 0
        b.vy = 0
        emit('impact', { attack: 'slam', x: b.x })
        const speed = 430 * Math.min(pace, 1.5)
        for (const dir of [-1, 1]) {
          s.waves.push({ x: b.x + dir * 43, dir, speed, delay: 0 })
          if (b.phase >= 2) s.waves.push({ x: b.x + dir * 43, dir, speed, delay: 0.42 })
        }
        emit('wave', { x: b.x })
        return true
      },
    },

    // The halo's talismans burn red, then fly at you. They can be cut.
    volley: {
      phases: 1,
      tell: 0.52,
      recover: 0.4,
      start(b, p) {
        b.face = p.x < b.x ? -1 : 1
      },
      update(b) {
        const p = s.player
        const n = b.phase >= 2 ? 5 : 3
        const ox = b.x + b.face * 10
        const oy = FLOOR - 170
        const base = Math.atan2(p.y - 22 - oy, p.x - ox)
        const speed = 330 * Math.min(pace, 1.5)
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.2
          s.shots.push({ x: ox, y: oy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 9, spin: i })
        }
        emit('volley', { n, x: ox })
        return true
      },
    },

    // Only when you're close: twists back, then sweeps the glaive low across the floor.
    sweep: {
      phases: 1,
      tell: 0.55,
      recover: 0.5,
      near: 170,
      start(b, p) {
        b.face = p.x < b.x ? -1 : 1
        b.data = { t: 0 }
      },
      update(b, dt) {
        b.data.t += dt
        return b.data.t >= 0.14
      },
      zones(b) {
        const a = b.x - b.face * 60
        const z = b.x + b.face * 200
        return [{ x: Math.min(a, z), y: FLOOR - 46, w: Math.abs(z - a), h: 46 }]
      },
    },

    // Plants the glaive. Seals light up in rows, one under you, then erupt. The gaps are safe.
    pillars: {
      phases: 2,
      tell: 0.85,
      recover: 0.35,
      start(b, p) {
        const step = 150
        const w = 54
        const warn = b.tellDur
        let x = p.x - Math.floor((p.x - LEFT) / step) * step
        for (; x < RIGHT; x += step) {
          if (x - w / 2 > LEFT && x + w / 2 < RIGHT) s.pillars.push({ x: x - w / 2, w, warn, warnDur: warn, up: 0, life: 0.45, lifeMax: 0.45 })
        }
        b.data = { t: 0 }
      },
      update(b, dt) {
        b.data.t += dt
        return b.data.t >= 0.45
      },
    },

    // One hand to the sky: columns are marked from the top, then seals fall. Stand between them.
    rain: {
      phases: 3,
      tell: 0.9,
      recover: 0.35,
      start(b, p) {
        const step = 170
        const warn = b.tellDur
        const xs = []
        for (let k = -5; k <= 5; k++) {
          const x = p.x + k * step
          if (x > LEFT + 20 && x < RIGHT - 20) xs.push(x)
        }
        xs.sort((a, c) => Math.abs(a - p.x) - Math.abs(c - p.x))
        for (const x of xs.slice(0, 5)) s.rain.push({ x, w: 36, warn, warnDur: warn, fall: 0, y: 14, landed: false })
        b.data = { t: 0 }
      },
      update(b, dt) {
        b.data.t += dt
        return b.data.t >= 0.5
      },
    },
  }

  // Phase III strings two attacks together; the chain always ends in a recovery.
  const CHAIN = { lunge: 'sweep', slam: 'volley' }

  function startAttack(name) {
    const b = s.boss
    b.attack = name
    b.history.unshift(name)
    b.history.length = Math.min(b.history.length, 2)
    const t = tellFor(ATTACKS[name].tell)
    setMode(b, 'tell', t)
    b.tellDur = t
    b.data = {}
    ATTACKS[name].start(b, s.player)
    emit('tell', { attack: name, x: b.x })
  }

  function chooseAttack() {
    const b = s.boss
    const p = s.player
    const dist = Math.abs(p.x - b.x)
    const pool = Object.keys(ATTACKS).filter((n) => ATTACKS[n].phases <= b.phase)
    const weights = pool.map((name) => {
      let w = 1
      if (name === 'sweep') w = dist < ATTACKS.sweep.near ? 2.4 : 0
      if (name === 'slam' && dist < 260) w += 0.8
      if ((name === 'lunge' || name === 'volley') && dist > 300) w += 0.6
      if (name === 'pillars' || name === 'rain') w += 0.4
      if (b.history[0] === name) w *= 0.25
      if (b.history[0] === name && b.history[1] === name) w = 0
      return w
    })
    let r = rng() * weights.reduce((a, x) => a + x, 0)
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i]
      if (r <= 0 && weights[i] > 0) return pool[i]
    }
    return 'volley'
  }

  function clearHazards() {
    s.shots = []
    s.waves = []
    s.pillars = []
    s.marks = []
    s.rain = []
  }

  // ---------- Boxes ----------
  const playerRect = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h })

  function crouchOf(b) {
    if (b.mode === 'tell' || b.mode === 'act') return CROUCH[b.mode][b.attack] ?? 0
    if (b.mode === 'recover') return 0.4
    return 0
  }

  function bossHeight(b) {
    // Lunging, it's bent low behind the glaive: low enough to jump at the top of a jump.
    if (b.mode === 'act' && b.attack === 'lunge') return 105
    return BOSS_H * (1 - 0.3 * crouchOf(b))
  }

  const contactRect = (b) => ({ x: b.x - 32, y: b.y - bossHeight(b), w: 64, h: bossHeight(b) })
  const hurtRect = (b) => ({ x: b.x - 40, y: b.y - bossHeight(b) - 6, w: 80, h: bossHeight(b) + 6 })
  const solid = (b) => b.mode !== 'intro' && b.mode !== 'roar' && b.mode !== 'dying'

  function slashRect(p) {
    if (p.atkDir === 'up') return { x: p.x - 30, y: p.y - p.h - 64, w: 60, h: 66 }
    if (p.atkDir === 'down') return { x: p.x - 28, y: p.y - 10, w: 56, h: 64 }
    return p.face > 0 ? { x: p.x + 4, y: p.y - 58, w: 66, h: 64 } : { x: p.x - 70, y: p.y - 58, w: 66, h: 64 }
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
    s.hitstop = 0.09
    emit('hurt', { x: p.x, y: p.y - 22, hp: p.hp })
    if (p.hp <= 0) end(false, 'dead')
  }

  function hurtBoss(dir) {
    const b = s.boss
    if (!solid(b) || b.hp <= 0) return false
    const p = s.player
    b.hp -= 1
    b.flash = 0.08
    s.hitstop = 0.045
    emit('hitBoss', { x: b.x, y: b.y - bossHeight(b) / 2, dir, from: p.x })
    if (b.hp <= 0) {
      // The final blow: everything dangerous goes, the world slows, the Warden kneels.
      setMode(b, 'dying', DYING)
      clearHazards()
      s.hitstop = 0.4
      s.slowmo = 0.6
      p.inv = 99
      emit('finalBlow', { x: b.x })
      emit('bossDown', { x: b.x })
      return true
    }
    const next = b.phase === 1 && b.hp <= b.maxHp * 0.65 ? 2 : b.phase === 2 && b.hp <= b.maxHp * 0.3 ? 3 : 0
    if (next) {
      b.phase = next
      b.vx = 0
      b.vy = 0
      b.y = FLOOR
      b.chained = false
      setMode(b, 'roar', ROAR)
      clearHazards()
      emit('roar', { x: b.x, phase: next })
      emit('phase', { phase: next })
    }
    return true
  }

  function end(won, reason) {
    if (s.over) return
    s.over = { won, reason, time: s.t, hitsTaken: s.player.hitsTaken }
    emit(won ? 'win' : reason === 'time' ? 'timeUp' : 'dead', { x: s.player.x })
  }

  // ---------- Step ----------
  function step(realDt, input) {
    s.time += realDt
    if (s.over) {
      s.ending += realDt
      return
    }
    if (s.hitstop > 0) {
      s.hitstop -= realDt
      return
    }
    let dt = realDt
    if (s.slowmo > 0) {
      s.slowmo -= realDt
      dt *= 0.35
    }

    if (s.intro > 0) {
      s.intro -= dt
      if (s.intro <= 0) {
        setMode(s.boss, 'idle', 0.6 / pace)
        emit('introEnd')
      }
    } else {
      s.t += dt
      if (s.t >= TIME_LIMIT) return end(false, 'time')
    }

    updatePlayer(dt, input)
    updateBoss(dt)
    updateHazards(dt)
  }

  function updatePlayer(dt, input) {
    const p = s.player
    p.inv = Math.max(0, p.inv - dt)
    p.dashCd -= dt
    p.atkCd -= dt
    p.atk -= dt
    p.atkT += dt
    p.landT += dt
    p.buffer = input.jumpPressed ? 0.12 : p.buffer - dt
    p.knock *= Math.pow(0.0008, dt)

    if (input.dashPressed && p.dashCd <= 0 && p.dash <= 0 && (p.ground || p.airDash)) {
      p.dash = 0.17
      p.dashCd = 0.48
      if (!p.ground) p.airDash = false
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
      if (dir) p.face = dir
      emit('dash', { x: p.x, dir: p.face })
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
      if (!input.jumpHeld && p.vy < 0) p.vy += 2800 * dt // a short hop when you let go early
      p.vy = Math.min(p.vy, 1100)
    }

    if (p.buffer > 0 && (p.ground || p.coyote > 0) && p.dash <= 0) {
      p.vy = -770
      p.ground = false
      p.coyote = 0
      p.buffer = 0
      emit('jump', { x: p.x })
    }

    if (input.attackPressed && p.atkCd <= 0) {
      p.atk = 0.12
      p.atkT = 0
      p.atkCd = 0.3
      p.atkHit = false
      p.atkDir = input.up ? 'up' : input.down && !p.ground ? 'down' : 'side'
      emit('slash', { x: p.x, dir: p.atkDir })
    }

    const wasGround = p.ground
    const fallSpeed = p.vy
    p.x = clamp(p.x + p.vx * dt, LEFT + p.w / 2, RIGHT - p.w / 2)
    p.y += p.vy * dt
    if (p.y >= FLOOR) {
      p.y = FLOOR
      p.vy = 0
      p.ground = true
      p.airDash = true
      p.coyote = 0.09
      if (!wasGround) {
        p.landT = 0
        emit('land', { x: p.x, hard: fallSpeed > 700 })
      }
    } else {
      p.ground = false
      p.coyote -= dt
    }
    p.runT = p.ground && p.dash <= 0 && Math.abs(p.vx) > 10 ? p.runT + dt : 0

    for (const t of p.trail) t.life -= dt
    p.trail = p.trail.filter((t) => t.life > 0)

    // The slash hits the Warden once per swing and cuts talismans out of the air.
    if (p.atk > 0) {
      const hit = slashRect(p)
      if (!p.atkHit && overlap(hit, hurtRect(s.boss)) && hurtBoss(p.atkDir)) {
        p.atkHit = true
        if (p.atkDir === 'down') {
          p.vy = -640 // bounce off it
          p.airDash = true
          emit('pogo', { x: p.x })
        } else if (p.atkDir === 'side') {
          p.knock = -p.face * 240
        }
      }
      for (const o of s.shots) {
        if (!o.dead && circleRect(o.x, o.y, o.r + 4, hit)) {
          o.dead = true
          emit('cut', { x: o.x, y: o.y })
          if (p.atkDir === 'down') {
            p.vy = -560
            emit('pogo', { x: p.x })
          }
        }
      }
    }
  }

  function updateBoss(dt) {
    const b = s.boss
    const p = s.player
    b.flash = Math.max(0, b.flash - dt)
    b.modeT += dt
    b.walking = false

    if (b.mode === 'intro') return

    if (b.mode === 'dying') {
      b.timer -= dt
      if (b.timer <= 0) end(true, 'win')
      return
    }

    if (b.mode === 'roar') {
      b.timer -= dt
      // The shockwave: pushes you away for most of the roar. It does no damage.
      if (ROAR - b.timer < 0.7 && Math.abs(p.x - b.x) < 260) {
        const away = p.x < b.x ? -1 : p.x > b.x ? 1 : -b.face
        p.knock = away * 520
      }
      if (b.modeT >= 0.25 && b.artPhase !== b.phase) b.artPhase = b.phase
      if (b.timer <= 0) {
        b.artPhase = b.phase
        setMode(b, 'idle', 0.4 / pace)
      }
      return
    }

    if (b.mode === 'idle') {
      b.face = p.x < b.x ? -1 : 1
      const dist = Math.abs(p.x - b.x)
      const walk = dist > 240 ? 1 : dist < 120 ? -0.6 : 0
      if (walk) {
        const step = b.face * walk * 95 * pace * dt
        b.x = clamp(b.x + step, LEFT + 40, RIGHT - 40)
        b.walking = true
        b.walked += Math.abs(step)
        if (b.walked > 55) {
          b.walked = 0
          emit('bossStep', { x: b.x })
        }
      }
      // It doesn't stand still to be hit: within reach, its next attack comes much sooner.
      b.timer -= dt * (dist < CROWD ? 6 : 1)
      if (b.timer <= 0) startAttack(chooseAttack())
    } else if (b.mode === 'tell') {
      b.timer -= dt
      if (b.timer <= 0) {
        setMode(b, 'act')
        emit('act', { attack: b.attack, x: b.x })
      }
    } else if (b.mode === 'act') {
      const attack = ATTACKS[b.attack]
      if (attack.update(b, dt) && b.mode === 'act') {
        const next = CHAIN[b.attack]
        if (b.phase === 3 && next && !b.chained) {
          b.chained = true
          startAttack(next)
        } else {
          b.chained = false
          setMode(b, 'recover', attack.recover / pace)
          emit('recover', { x: b.x })
        }
      }
    } else if (b.mode === 'recover') {
      b.timer -= dt
      if (b.timer <= 0) {
        const gap = b.phase === 3 ? 0.6 : b.phase === 2 ? 0.8 : 1
        setMode(b, 'idle', (rand(0.35, 0.75) / pace) * gap)
      }
    }

    if (!solid(b) || s.over) return
    const pr = playerRect(p)
    if (overlap(pr, contactRect(b))) return hurtPlayer(b.x)
    if (b.mode === 'act' && ATTACKS[b.attack].zones) {
      for (const z of ATTACKS[b.attack].zones(b)) if (overlap(pr, z)) return hurtPlayer(b.x)
    }
  }

  function updateHazards(dt) {
    const p = s.player
    const pr = playerRect(p)

    for (const o of s.shots) {
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.spin += dt
      if (o.y + o.r >= FLOOR || o.x < LEFT - 20 || o.x > RIGHT + 20 || o.y < -40) o.dead = true
      if (!o.dead && circleRect(o.x, o.y, o.r - 2, pr)) {
        o.dead = true
        hurtPlayer(o.x)
      }
    }
    s.shots = s.shots.filter((o) => !o.dead)

    for (const w of s.waves) {
      if (w.delay > 0) {
        w.delay -= dt
        if (w.delay <= 0) emit('wave', { x: w.x })
        continue
      }
      w.x += w.dir * w.speed * dt
      if (w.x < LEFT || w.x > RIGHT) w.dead = true
      if (!w.dead && overlap(pr, { x: w.x - 11, y: FLOOR - 30, w: 22, h: 30 })) hurtPlayer(w.x)
    }
    s.waves = s.waves.filter((w) => !w.dead)

    let erupted = false
    for (const pl of s.pillars) {
      if (pl.warn > 0) {
        pl.warn -= dt
        if (pl.warn <= 0) erupted = true
        continue
      }
      pl.up = Math.min(1, pl.up + dt / 0.07)
      pl.life -= dt
      const height = 200 * pl.up
      if (overlap(pr, { x: pl.x + 4, y: FLOOR - height, w: pl.w - 8, h: height })) hurtPlayer(pl.x + pl.w / 2)
      if (pl.life <= 0) pl.dead = true
    }
    if (erupted) emit('pillarsUp', { x: s.boss.x })
    s.pillars = s.pillars.filter((pl) => !pl.dead)

    let fell = false
    let landed = false
    for (const r of s.rain) {
      if (r.warn > 0) {
        r.warn -= dt
        if (r.warn <= 0) fell = true
        continue
      }
      r.fall = Math.min(1, r.fall + dt / 0.5)
      r.y = 14 + (FLOOR - 22) * r.fall ** 3
      if (overlap(pr, { x: r.x - 14, y: r.y - 14, w: 28, h: 28 })) hurtPlayer(r.x)
      if (r.fall >= 1) {
        r.dead = true
        landed = true
      }
    }
    if (fell) emit('rainFall', { xs: s.rain.map((r) => r.x) })
    if (landed) emit('rainHit', { xs: s.rain.filter((r) => r.dead).map((r) => r.x) })
    s.rain = s.rain.filter((r) => !r.dead)

    for (const m of s.marks) m.life -= dt
    s.marks = s.marks.filter((m) => m.life > 0)
  }

  function drainEvents() {
    const out = s.events
    s.events = []
    return out
  }

  // Starts an attack now, whatever the Warden was doing. For tests and the browser test hook.
  function force(name) {
    startAttack(name)
  }

  return { step, drainEvents, force, state: s }
}

// How hard today's boss is. Longer passes, later passes and the level setting all add up.
export function difficultyFor({ minutes, passNo, level }) {
  const lengthBonus = { 5: 0, 10: 0.06, 15: 0.12, 20: 0.16, 30: 0.24, 45: 0.32, 60: 0.4 }[minutes] ?? minutes / 150
  const levelBase = { standard: 1, hard: 1.25, brutal: 1.5 }[level] ?? 1
  return levelBase + lengthBonus + 0.07 * Math.max(0, passNo - 1)
}
