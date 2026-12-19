// Turns the game state into pixel-art frames, 640 × 360, in the order the approved
// mockup composes them. Poses come from the mockup's animation scripts; particles,
// shake and the zoom punch come from the game's events.
import { FLOOR, TIME_LIMIT } from '../game.js'
import { E, G, P, PX, R, blit, clamp, glow, lerp, newLayer, renderSlot, rgba, slot, trackInk } from './pixel.js'
import { makeFx, mixPose, poseAt } from './rig.js'
import { WA, drawSmear, drawWanderer, slashSmear } from './wanderer.js'
import { BA, B_POSE, drawTag } from './warden.js'
import { drawMarker, drawPillar, drawRainWarn, drawWave } from './hazards.js'
import { createWorld } from './world.js'
import { drawText, textWidth } from './font.js'
import { drawHud, drawIntro } from './hud.js'
import { PS, flushFx, flushGlow, pixShadow, wanderer, warden } from './compose.js'

export const ART_W = 640
export const ART_H = 360

// The canvas's CSS size: the largest whole-number multiple of the art (counted in device
// pixels, so every art pixel is the same size) unless that is under 80% of an exact fit,
// in which case it fits exactly. Never stretched unevenly.
export function fitCanvas(width, height, dpr = 1) {
  const exact = Math.min(width / ART_W, height / ART_H)
  const whole = Math.floor(exact * dpr) / dpr
  if (whole >= 1 / dpr && whole >= exact * 0.8) {
    return { width: Math.round(ART_W * whole), height: Math.round(ART_H * whole), whole: true }
  }
  return { width: Math.floor(ART_W * exact), height: Math.floor(ART_H * exact), whole: false }
}

// Shortens text to fit `max` art pixels, ending in "...".
function fit(text, max, sc = 1) {
  if (textWidth(text, sc) <= max) return text
  let s = text
  while (s.length > 1 && textWidth(s + '...', sc) > max) s = s.slice(0, -1)
  return s.trimEnd() + '...'
}

const HINT = 'A D MOVE   SPACE JUMP   J SLASH   SHIFT DASH   W S AIM   M SOUND'

// Each windup: its pose and how fast the body settles into it (from the mockup's cells).
const TELL = {
  lunge: ['lungeTell', 2.5],
  slam: ['slamTell', 2],
  volley: ['volleyTell', 2],
  sweep: ['sweepTell', 2.2],
  pillars: ['pillarTell', 3],
  rain: ['rainTell', 3],
}
// Where each attack leaves the body, for the recovery to start from.
const ACT_END = {
  lunge: 'lungeAct',
  slam: 'slamLand',
  volley: 'volleyTell',
  sweep: 'sweepAct',
  pillars: 'pillarTell',
  rain: 'rainTell',
}

export function createRenderer(canvas, { reducedMotion = false } = {}) {
  canvas.width = ART_W
  canvas.height = ART_H
  const out = canvas.getContext('2d')
  out.imageSmoothingEnabled = false
  const frame = newLayer(ART_W, ART_H)
  const it = { ww: 960, wh: 540, aw: ART_W, ah: ART_H, F: frame.g, slots: new Map(), cache: {}, G: [] }
  it.soft = trackInk(newLayer(ART_W, ART_H))
  it.hard = trackInk(newLayer(ART_W, ART_H))
  it.glow = newLayer(ART_W, ART_H)
  it.S = it.soft.g
  it.H = it.hard.g
  const hud = { aw: ART_W, ah: ART_H, F: out, cache: {} }
  const world = createWorld()
  const fx = makeFx()
  let odd = 0
  const add = (p) => {
    if (reducedMotion && odd++ % 2) return // half the particles under reduced motion
    fx.add(p)
  }
  const rnd = Math.random
  const me = { name: 'me' }
  const v = { t: 0, hurtAt: -9, bossHitAt: -9, shake: 0, dirX: 0, zoom: 0, lastAct: B_POSE.recover, runStep: -1 }

  function burst(n, o) {
    for (let i = 0; i < n; i++) add(typeof o === 'function' ? o(i) : { ...o })
  }

  // ---------- events → particles, shake, timestamps ----------
  function react(e, s) {
    const b = s.boss
    const p = s.player
    const shake = (a, dir = 0) => {
      if (reducedMotion) return
      v.shake = Math.max(v.shake, a)
      v.dirX = dir
    }
    switch (e.type) {
      case 'hitBoss': {
        v.bossHitAt = v.t
        const side = e.from < b.x ? -1 : 1
        const base = e.dir === 'up' ? -Math.PI / 2 : e.dir === 'down' ? Math.PI / 2 : side < 0 ? Math.PI : 0
        const hx = e.dir === 'side' ? b.x + side * 26 : p.x
        const hy = e.dir === 'up' ? b.y - 140 : e.dir === 'down' ? b.y - 120 : e.y
        burst(14, (i) => {
          const a = base + Math.PI + (rnd() - 0.5) * 1.6
          return { kind: 'spark', x: hx, y: hy, vx: Math.cos(a) * (250 + rnd() * 300), vy: Math.sin(a) * 260, life: 0.26, size: 1.8, color: i % 3 ? '#ffffff' : P.day, drag: 0.9 }
        })
        shake(1.5, -side)
        break
      }
      case 'cut':
        burst(5, () => ({ kind: 'paper', x: e.x, y: e.y, vx: (rnd() - 0.5) * 240, vy: -120 + rnd() * 100, g: 300, life: 0.8, size: 2.4, vr: 8 }))
        burst(6, (i) => {
          const a = rnd() * Math.PI * 2
          return { kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, life: 0.2, size: 1.4, color: i % 2 ? P.rose : '#ffffff', drag: 0.88 }
        })
        break
      case 'hurt':
        v.hurtAt = v.t
        burst(10, (i) => {
          const a = rnd() * Math.PI * 2
          return { kind: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 0.25, size: 1.6, color: i % 2 ? P.rose : '#ffffff', drag: 0.88 }
        })
        shake(4)
        break
      case 'land':
        burst(e.hard ? 9 : 5, () => ({ kind: 'dust', x: e.x + (rnd() - 0.5) * 24, y: FLOOR - 2, vx: (rnd() - 0.5) * 90, vy: -20, life: 0.5, size: 4 }))
        break
      case 'jump':
        burst(3, () => ({ kind: 'dust', x: e.x + (rnd() - 0.5) * 14, y: FLOOR - 2, vx: (rnd() - 0.5) * 60, vy: -16, life: 0.4, size: 3 }))
        break
      case 'dash':
        burst(4, () => ({ kind: 'dust', x: e.x - e.dir * 10, y: FLOOR - 2, vx: -e.dir * (60 + rnd() * 60), vy: -14, life: 0.4, size: 3.5 }))
        break
      case 'pogo':
        burst(10, (i) => ({ kind: 'spark', x: p.x, y: p.y + 6, vx: (rnd() - 0.5) * 280, vy: 56 + rnd() * 140, life: 0.25, size: 1.2, color: i % 2 ? P.day : '#ffffff', drag: 0.9 }))
        break
      case 'act':
        if (e.attack === 'lunge') burst(6, () => ({ kind: 'dust', x: b.x - b.face * 10, y: FLOOR - 2, vx: -b.face * (150 + rnd() * 80), vy: -20, life: 0.5, size: 6 }))
        break
      case 'impact':
        if (e.attack === 'slam') {
          burst(10, () => ({ kind: 'debris', x: e.x + (rnd() - 0.5) * 40, y: FLOOR - 4, vx: (rnd() - 0.5) * 260, vy: -150 - rnd() * 200, g: 900, life: 0.9, size: 2.5 + rnd() * 2, vr: 10 }))
          burst(8, () => ({ kind: 'dust', x: e.x + (rnd() - 0.5) * 60, y: FLOOR - 4, vx: (rnd() - 0.5) * 200, vy: -30, life: 0.6, size: 7 }))
          add({ kind: 'ring', x: e.x, y: FLOOR - 2, life: 0.45, size: 120, color: P.amber, flat: 0.12 })
          shake(5)
        } else {
          burst(4, () => ({ kind: 'dust', x: e.x, y: FLOOR - 2, vx: (rnd() - 0.5) * 120, vy: -20, life: 0.4, size: 5 }))
          shake(2, b.face)
        }
        break
      case 'pillarsUp':
        shake(3)
        break
      case 'rainHit':
        for (const x of e.xs || []) burst(3, () => ({ kind: 'dust', x: x + (rnd() - 0.5) * 16, y: FLOOR - 2, vx: (rnd() - 0.5) * 100, vy: -24, life: 0.45, size: 4 }))
        break
      case 'roar':
        add({ kind: 'ring', x: b.x, y: FLOOR - 108, life: 0.6, size: 264, color: P.rose })
        add({ kind: 'ring', x: b.x, y: FLOOR - 108, life: 0.8, size: 360, color: '#ffffff' })
        burst(6, () => ({ kind: 'debris', x: b.x + (rnd() - 0.5) * 40, y: FLOOR - 120, vx: (rnd() - 0.5) * 300, vy: -200, g: 900, life: 0.9, size: 3, vr: 9, color: P.bronze1 }))
        shake(6)
        if (!reducedMotion) v.zoom = Math.max(v.zoom, 0.05)
        break
      case 'finalBlow':
        burst(22, (i) => {
          const a = rnd() * Math.PI * 2
          return { kind: 'spark', x: b.x, y: FLOOR - 100, vx: Math.cos(a) * (300 + rnd() * 300), vy: Math.sin(a) * 300, life: 0.4, size: 2, color: i % 3 ? '#ffffff' : P.amber, drag: 0.9 }
        })
        shake(6)
        if (!reducedMotion) v.zoom = Math.max(v.zoom, 0.07)
        break
      case 'win':
        add({ kind: 'ring', x: b.x, y: FLOOR - 72, life: 0.7, size: 300, color: P.amber })
        burst(26, () => ({ kind: 'debris', x: b.x + (rnd() - 0.5) * 72, y: FLOOR - rnd() * 130, vx: (rnd() - 0.5) * 380, vy: -100 - rnd() * 300, g: 900, life: 1.1, size: 3 + rnd() * 4, vr: 9, color: rnd() < 0.5 ? P.bronze1 : P.stone3 }))
        break
    }
  }

  // ---------- the Warden's pose ----------
  function bossPose(s, t) {
    const b = s.boss
    const idle = poseAt(BA.idle, t)
    const key = (k) => k + b.face
    if (s.over?.won) {
      const k = clamp(s.ending / 0.9, 0, 1)
      return { p: B_POSE.kneel, alpha: 1 - E.out(clamp(k * 3, 0, 1)), fps: 12, key: 'break' }
    }
    switch (b.mode) {
      case 'idle': {
        let p = b.walking ? poseAt(BA.walk, t) : idle
        const sinceHit = t - v.bossHitAt
        if (sinceHit < 0.5) p = mixPose(B_POSE.hurt, p, E.out(sinceHit / 0.5))
        // back from a recovery or a roar
        if (b.modeT < 0.35 && (b.prevMode === 'recover' || b.prevMode === 'roar')) {
          p = mixPose(b.prevMode === 'roar' ? B_POSE.roar : B_POSE.recover, p, E.io(b.modeT / 0.35))
          return { p, fps: 12, key: key('back') }
        }
        return { p, fps: b.walking ? 10 : 8, key: key(b.walking ? 'walk' : 'idle') }
      }
      case 'tell': {
        const [pose, rate] = TELL[b.attack]
        const k = clamp(b.modeT / b.tellDur, 0, 1)
        const from = b.prevMode === 'act' ? v.lastAct : idle
        const dx = b.attack === 'lunge' && b.prevMode !== 'act' ? -b.face * 8 * E.out(k) : 0
        return { p: mixPose(from, B_POSE[pose], E.out(clamp(k * rate, 0, 1))), fps: 12, key: key('tell' + b.attack), dx }
      }
      case 'act': {
        let r
        if (b.attack === 'lunge') r = { p: B_POSE.lungeAct, fps: 24, key: 'lunge' }
        else if (b.attack === 'slam') r = { p: B_POSE.slamAir, fps: 15, key: 'air', lift: FLOOR - b.y }
        else if (b.attack === 'sweep') r = { p: mixPose(B_POSE.sweepTell, B_POSE.sweepAct, E.snap(clamp(b.modeT / 0.14, 0, 1))), fps: 24, key: 'sweep' }
        else r = { p: B_POSE[ACT_END[b.attack]], fps: 12, key: b.attack }
        v.lastAct = b.attack === 'slam' ? B_POSE.slamLand : r.p
        r.key = key(r.key)
        return r
      }
      case 'recover': {
        const k = clamp(b.modeT / Math.max(1e-3, b.modeT + b.timer), 0, 1)
        const q = b.attack === 'slam' ? E.io(clamp((k - 0.25) / 0.75, 0, 1)) : E.out(clamp(k * 3, 0, 1))
        const p = mixPose(B_POSE[ACT_END[b.attack]], B_POSE.recover, q)
        return { p: { ...p, crouch: p.crouch + Math.sin(t * 2) * 0.03 * q }, fps: 12, key: key('rec') }
      }
      case 'roar':
        return { p: mixPose(idle, B_POSE.roar, E.out(clamp((b.modeT / 1.3) * 4, 0, 1))), fps: 12, key: key('roar') }
      case 'dying': {
        const k = clamp(b.modeT / 1.4, 0, 1)
        return { p: mixPose(idle, B_POSE.kneel, E.out(clamp(k * 2.5, 0, 1))), fps: 12, key: key('kneel'), dx: Math.round(Math.sin(t * 60) * 1.5 * k) }
      }
      default:
        return { p: idle, fps: 8, key: key('idle') }
    }
  }

  // ---------- the Wanderer's pose ----------
  function playerPose(s, t) {
    const p = s.player
    const over = s.over
    const face = p.face
    if (over && !over.won && over.reason === 'dead') {
      const u = s.ending
      const alpha = u < 1.1 ? 1 : clamp(1 - (u - 1.1) / 0.5, 0, 1)
      return { p: poseAt(WA.death, u), alpha, hideScarf: alpha < 1, fps: 12, key: 'death' + face }
    }
    if (over?.won) return { p: poseAt(WA.win, Math.min(s.ending, 2.3)), fps: 12, key: 'win' + face }
    const sinceHurt = t - v.hurtAt
    let r
    if (sinceHurt < 0.5) {
      const pose = sinceHurt < 0.3 ? WA.hurt : mixPose(WA.hurt, poseAt(WA.idle, t), E.out(clamp((sinceHurt - 0.3) / 0.2, 0, 1)))
      r = { p: pose, flash: sinceHurt < 0.07 ? 1 : 0, fps: 12, key: 'hurt' }
    } else if (p.dash > 0) r = { p: WA.dash, fps: 15, key: 'dash' }
    else if (p.atkT < 0.34) {
      const A = p.atkDir === 'up' ? WA.slashUp : p.atkDir === 'down' ? WA.slashDown : WA.slashSide
      r = { p: poseAt(A, p.atkT), smear: slashSmear(p.atkDir, p.atkT), fps: 20, key: 's' + p.atkDir }
    } else if (!p.ground) {
      const u = clamp((p.vy + 770) / 1540, 0, 1)
      const pose = u < 0.35 ? WA.rise : u < 0.6 ? mixPose(WA.rise, WA.apex, (u - 0.35) / 0.25) : mixPose(WA.apex, WA.fall, clamp((u - 0.6) / 0.25, 0, 1))
      r = { p: pose, fps: 12, key: 'air' }
    } else if (p.landT < 0.16) r = { p: mixPose(WA.land, poseAt(WA.idle, 0), E.out(p.landT / 0.16)), fps: 12, key: 'land' }
    else if (p.runT > 0) r = { p: poseAt(WA.run, p.runT), fps: 16, key: 'run' }
    else r = { p: poseAt(WA.idle, t), fps: 8, key: 'idle' }
    // blinking while you can't be hit again (not after the final blow)
    const blink = p.inv > 0 && p.inv < 2 && sinceHurt > 0.1 && Math.floor(sinceHurt * 14) % 2 === 0
    r.alpha = blink ? 0.25 : 1
    r.key += face + (blink ? 'b' : '')
    return r
  }

  // A dash afterimage, facing the way you dash.
  function ghost(name, x, y, face, a) {
    const sl = slot(it, name, 220, 170, 110, 128)
    const al = Math.max(0.125, Math.round(a * 8) / 8)
    renderSlot(sl, `ghost${al}${face}`, (g) => drawWanderer(g, 0, 0, face, WA.dash, { scale: PS, tint: P.dayDeep }), { alpha: al, rim: false, outline: false })
    blit(it, sl, x, y)
  }

  // ---------- one frame ----------
  function draw(s, events, dt, { name = '' } = {}) {
    const b = s.boss
    const p = s.player
    // Animation stops for hitstop and slows with the slow motion, like the game.
    const rate = s.hitstop > 0 && !s.over ? 0 : s.slowmo > 0 ? 0.35 : 1
    const adt = dt * rate
    v.t += adt
    const t = v.t
    const chance = (q) => rnd() < q * Math.min(1, adt * 60)
    for (const e of events) react(e, s)

    const F = it.F
    F.setTransform(1, 0, 0, 1, 0, 0)
    F.globalAlpha = 1
    F.globalCompositeOperation = 'source-over'
    F.clearRect(0, 0, ART_W, ART_H)
    it.G.length = 0
    G.glowSink = it.G
    for (const L of [it.soft, it.hard]) {
      L.g.setTransform(1, 0, 0, 1, 0, 0)
      L.g.clearRect(0, 0, L.w, L.h)
      L.inked = false
      L.g.setTransform(1 / PX, 0, 0, 1 / PX, 0, 0)
    }
    const phase = b.artPhase

    // Ambient particles.
    if (b.mode === 'recover' && chance(0.15)) add({ kind: 'steam', x: b.x + (rnd() < 0.5 ? -24 : 24), y: FLOOR - 120, vx: (rnd() - 0.5) * 20, vy: -30, life: 1, size: 6 })
    if (phase === 3 && !s.over && b.mode !== 'dying' && chance(0.5)) add({ kind: 'ember', x: b.x + (rnd() - 0.5) * 60, y: FLOOR - 70 - rnd() * 70, vx: (rnd() - 0.5) * 30, vy: -40 - rnd() * 50, life: 1.2, size: 1.2, color: P.rose })
    if (b.mode === 'dying' && chance(0.6)) add({ kind: 'ember', x: b.x + (rnd() - 0.5) * 72, y: FLOOR - rnd() * 144, vx: (rnd() - 0.5) * 40, vy: -60, life: 0.8, size: 1.4, color: P.amber })
    if (s.over && !s.over.won && s.over.reason === 'dead' && s.ending > 1.1 && s.ending < 1.6 && chance(0.8)) {
      burst(3, () => ({ kind: 'mote', x: p.x + (rnd() - 0.5) * 22, y: FLOOR - rnd() * 39, vx: (rnd() - 0.5) * 22, vy: -22 - rnd() * 34, life: 1.1, size: 1.2 + rnd() * 0.6 }))
    }
    const step = Math.floor(p.runT / 0.25)
    if (p.runT > 0 && step !== v.runStep) add({ kind: 'dust', x: p.x - p.face * 6, y: FLOOR - 1, vx: -p.face * 55, vy: -10, life: 0.45, size: 3 })
    v.runStep = p.runT > 0 ? step : -1

    // The far world, then hazards on the floor.
    world.back(it, t, { phase, cam: (p.x - 480) / 480 })
    for (const m of s.marks) drawMarker(it.S, m.x, m.w, FLOOR, t)
    for (const w of s.waves) if (w.delay <= 0) drawWave(it.S, w.x, FLOOR, w.dir, t, 1.2)
    for (const pl of s.pillars) if (pl.warn > 0) drawPillar(it.S, pl.x, pl.w, FLOOR, 'warn', 1 - pl.warn / pl.warnDur, t)
    for (const r of s.rain) if (r.warn > 0) drawRainWarn(it.S, r.x, FLOOR, t, 1 - r.warn / r.warnDur)
    if (b.mode === 'act' && b.attack === 'lunge') {
      const k = clamp((b.data.dist || 0) / 420, 0, 1)
      const dir = b.data.dir || b.face
      it.S.fillStyle = rgba(P.rose, 0.55 * (1 - k))
      for (let i = 0; i < 5; i++) it.S.fillRect(dir > 0 ? b.x - 130 + i * 8 : b.x + 130 - i * 8 - 95, FLOOR - 100 + i * 15, 95, Math.max(2, PX))
    }
    flushFx(it)

    // The Warden.
    const bp = bossPose(s, t)
    const lift = bp.lift || 0
    let bx = b.x + (bp.dx || 0)
    const sinceHit = t - v.bossHitAt
    if (sinceHit < 0.5 && (b.mode === 'idle' || b.mode === 'recover')) bx += Math.sign(b.x - p.x || 1) * 4 * (1 - E.out(sinceHit / 0.5))
    const bAlpha = bp.alpha ?? 1
    if (bAlpha > 0) {
      pixShadow(it, b.x, FLOOR, 56, clamp(1 - lift / 200, 0.3, 1))
      warden(it, 'boss', { x: bx, y: FLOOR, face: b.face, p: bp.p, phase, t, lift, alpha: bAlpha, flash: b.flash > 0 ? 1 : 0, fps: bp.fps, key: bp.key, rimSide: bx < 480 ? 1 : -1 })
    }

    // The Wanderer, with dash afterimages.
    const wp = playerPose(s, t)
    const trail = p.trail
    for (let i = 0; i < 3; i++) {
      const q = trail[Math.floor((i * trail.length) / 3)]
      if (q && p.dash > 0) ghost('g' + i, q.x, q.y, p.face, 0.6 * (q.life / 0.18))
    }
    const wAlpha = wp.alpha ?? 1
    pixShadow(it, p.x, FLOOR, 18, clamp(1 - (FLOOR - p.y) / 160, 0.25, 1) * (wAlpha > 0.5 ? 1 : 0.5))
    if (wAlpha > 0) wanderer(it, me, { x: p.x, y: p.y, face: p.face, p: wp.p, t, dt: adt, smear: wp.smear, wind: -300 - p.vx * 2.5, alpha: wAlpha, flash: wp.flash || 0, hideScarf: wp.hideScarf, fps: wp.fps, key: wp.key, rimSide: p.x < 480 ? 1 : -1 })

    // Talismans, falling seals, the sweep's arc, erupting pillars.
    for (const o of s.shots) {
      const ang = Math.atan2(o.vy, o.vx)
      for (let k = 1; k < 5; k++) glow(it.H, o.x - Math.cos(ang) * k * 9, o.y - Math.sin(ang) * k * 9, 9 - k, P.rose, 0.25)
      drawTag(it.H, o.x, o.y, ang + Math.PI / 2 + t * 6 + (o.spin || 0), 1.6, 1, null, PX)
    }
    for (const r of s.rain) {
      if (r.warn > 0) continue
      for (let q = 1; q < 6; q++) glow(it.H, r.x, r.y - q * 12, 10 - q, P.rose, 0.25)
      drawTag(it.H, r.x, r.y, 0, 1.9, 1, null, PX)
    }
    if (b.attack === 'sweep' && (b.mode === 'act' || (b.mode === 'recover' && b.modeT < 0.25))) {
      const swing = b.mode === 'act' ? E.snap(clamp(b.modeT / 0.14, 0, 1)) : 1
      const k = b.mode === 'act' ? 1 : 1 - b.modeT / 0.25
      const f = b.face
      drawSmear(it.H, { cx: b.x, cy: FLOOR - 40, a0: -1.6 * f, a1: lerp(-1.6, 1.7, swing) * f, R: 165, th: 36, k, color: P.rose, edge: R.rose[5], flat: 0.2, w1: PX })
    }
    for (const pl of s.pillars) if (pl.warn <= 0) drawPillar(it.S, pl.x, pl.w, FLOOR, 'up', 1 - pl.life / pl.lifeMax, t)

    fx.step(adt)
    fx.draw(it)
    flushFx(it)
    world.front(it, t, { phase })
    flushGlow(it)
    world.vignette(it, phase)
    G.glowSink = null

    // Onto the screen, with shake and the zoom punch; the HUD stays still on top.
    v.shake *= Math.pow(0.0006, dt)
    v.zoom *= Math.pow(0.002, dt)
    if (v.shake < 0.3) v.shake = 0
    if (v.zoom < 0.002) v.zoom = 0
    const sx = Math.round((rnd() * 2 - 1) * v.shake + v.dirX * v.shake * 0.5)
    const sy = Math.round((rnd() * 2 - 1) * v.shake * 0.7)
    out.setTransform(1, 0, 0, 1, 0, 0)
    out.globalAlpha = 1
    out.globalCompositeOperation = 'source-over'
    out.fillStyle = R.ink[0]
    out.fillRect(0, 0, ART_W, ART_H)
    if (v.zoom > 0) {
      const z = 1 + v.zoom
      const sw = ART_W / z
      const sh = ART_H / z
      out.drawImage(frame.c, (ART_W - sw) / 2 - sx, (ART_H - sh) / 2 - sy, sw, sh, 0, 0, ART_W, ART_H)
    } else out.drawImage(frame.c, sx, sy)

    const comma = name.lastIndexOf(', ')
    const title = comma > 0 ? name.slice(0, comma) : name
    const sub = comma > 0 ? name.slice(comma + 2) : ''
    if (s.intro > 0) {
      const u = 1 - s.intro / 1.6
      drawIntro(hud, clamp(Math.sin(u * Math.PI) * 2.2, 0, 1), fit(title.toUpperCase(), ART_W - 40, 2), sub)
    } else {
      const left = Math.max(0, TIME_LIMIT - s.t)
      const secs = Math.ceil(left)
      drawHud(hud, {
        name: fit(name.toUpperCase(), ART_W - 8 - 30 - 44 - 6),
        phase,
        hp: Math.max(0, p.hp),
        boss: Math.max(0, b.hp) / b.maxHp,
        time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
      })
      if (s.t < 3.5 && !s.over) drawText(out, HINT, ART_W / 2, ART_H - 14, R.stone[6], 1, 1, 'center', R.ink[0])
    }
  }

  function sizeTo(width, height, dpr = 1) {
    const r = fitCanvas(width, height, dpr)
    canvas.style.width = `${r.width}px`
    canvas.style.height = `${r.height}px`
    return r
  }

  return { draw, sizeTo }
}
